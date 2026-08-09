import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

async function ensureBucket() {
  const { data: buckets } = await getSupabaseAdmin().storage.listBuckets();
  const exists = buckets?.some((b) => b.name === "avatars");
  if (!exists) {
    await getSupabaseAdmin().storage.createBucket("avatars", { public: true });
  }
}

function extractStoragePath(imageUrl: string): string | null {
  const match = imageUrl.match(/\/storage\/v1\/object\/public\/avatars\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function deleteOldAvatar(imageUrl: string | null) {
  if (!imageUrl) return;
  const path = extractStoragePath(imageUrl);
  if (!path) return;
  await getSupabaseAdmin().storage.from("avatars").remove([path]);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const oldUrl = formData.get("oldUrl") as string | null;

  if (!file) {
    return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json({ message: "Unsupported file format" }, { status: 400 });
  }

  if (file.size > 2 * 1024 * 1024) {
    return NextResponse.json({ message: "Maximum file size is 2MB" }, { status: 400 });
  }

  await deleteOldAvatar(oldUrl);

  await ensureBucket();

  const ext = file.name.split(".").pop() || "jpg";
  const filename = `${session.user.id}-${Date.now()}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await getSupabaseAdmin().storage
    .from("avatars")
    .upload(filename, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  const { data: urlData } = getSupabaseAdmin().storage
    .from("avatars")
    .getPublicUrl(filename);

  if (!urlData?.publicUrl) {
    return NextResponse.json({ message: "Failed to get public URL" }, { status: 500 });
  }

  return NextResponse.json({ url: urlData.publicUrl });
}

