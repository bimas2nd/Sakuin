import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import OpenAI from "openai";
import { supabaseAdmin } from "@/lib/supabase";

const ollama = new OpenAI({
  baseURL: process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
  apiKey: "ollama",
});

const VISION_MODEL = process.env.OLLAMA_VISION_MODEL || "llama3.2-vision:11b";

async function ensureBucket() {
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  const exists = buckets?.some((b) => b.name === "receipts");
  if (!exists) {
    await supabaseAdmin.storage.createBucket("receipts", { public: true });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Login dulu!" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ message: "Format file harus JPEG, PNG, WebP, atau GIF" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ message: "Max file size 5MB" }, { status: 400 });
    }

    await ensureBucket();

    const ext = file.name.split(".").pop() || "jpg";
    const filename = `receipts/${session.user.id}-${Date.now()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabaseAdmin.storage
      .from("receipts")
      .upload(filename, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json({ message: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = supabaseAdmin.storage
      .from("receipts")
      .getPublicUrl(filename);

    const imageUrl = urlData?.publicUrl;

    if (!imageUrl) {
      return NextResponse.json({ message: "Failed to get public URL" }, { status: 500 });
    }

    const base64 = buffer.toString("base64");
    const mimeType = file.type;
    const dataUri = `data:${mimeType};base64,${base64}`;

    const visionResponse = await ollama.chat.completions.create({
      model: VISION_MODEL,
      messages: [
        {
          role: "system",
          content: `Anda adalah asisten yang membaca struk belanja. Analisis gambar struk dan berikan informasi berikut dalam format JSON:
{
  "items": [
    { "name": "nama item", "price": 12345 }
  ],
  "total": 12345,
  "date": "YYYY-MM-DD jika terbaca",
  "store": "nama toko jika terbaca"
}

Hanya return JSON, tanpa teks lain. Jika tidak bisa membaca struk, return {"items":[],"total":0,"date":"","store":""}`
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Bacain struk ini" },
            { type: "image_url", image_url: { url: dataUri } }
          ]
        }
      ],
      max_tokens: 1024,
    });

    const rawText = visionResponse.choices[0]?.message?.content || "{}";
    let receiptData: any = {};

    try {
      const cleaned = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      receiptData = JSON.parse(cleaned);
    } catch {
      receiptData = { items: [], total: 0, date: "", store: "" };
    }

    return NextResponse.json({
      imageUrl,
      receipt: receiptData,
    });

  } catch (error: any) {
    console.error("Receipt OCR Error:", error);
    const msg = error?.message || "";
    if (msg.includes("ECONNREFUSED") || msg.includes("connect")) {
      return NextResponse.json({ message: "Ollama gak jalan. Jalankan: ollama serve" }, { status: 503 });
    }
    if (msg.includes("model") && (msg.includes("not found") || msg.includes("404"))) {
      return NextResponse.json({ message: `Model ${VISION_MODEL} belum di-pull. Jalankan: ollama pull ${VISION_MODEL}` }, { status: 404 });
    }
    return NextResponse.json({ message: "Gagal baca struk." }, { status: 500 });
  }
}
