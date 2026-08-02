import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth"; // FIX: Import dari lib/auth
import prisma from "@/lib/prisma";

// ==========================================
// FITUR HAPUS DOMPET (DELETE)
// ==========================================
export async function DELETE(
  req: Request, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;

    const deletedWallet = await prisma.wallet.deleteMany({
      where: { 
        id: id,
        userId: session.user.id 
      }
    });

    if (deletedWallet.count === 0) {
      return NextResponse.json({ message: "Dompet ga ketemu!" }, { status: 404 });
    }

    return NextResponse.json({ message: "Sarang duit berhasil dilenyapkan!" }, { status: 200 });
  } catch (error) {
    console.error("Gagal Hapus Dompet:", error);
    return NextResponse.json({ message: "Gagal ngehapus dompet bos." }, { status: 500 });
  }
}

// ==========================================
// FITUR UPDATE/EDIT DOMPET (PATCH)
// ==========================================
export async function PATCH(
  req: Request, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;

    const body = await req.json();
    const { name, type, category, balance, limit, dueDate } = body;

    const updatedWallet = await prisma.wallet.updateMany({
      where: { 
        id: id,
        userId: session.user.id 
      },
      data: {
        name,
        type,
        category: category || null,
        balance,
        limit,
        dueDate: dueDate || null,
      }
    });

    if (updatedWallet.count === 0) {
      return NextResponse.json({ message: "Dompet ga ketemu!" }, { status: 404 });
    }

    return NextResponse.json({ message: "Sarang duit berhasil di-upgrade!" }, { status: 200 });
  } catch (error) {
    console.error("Gagal Edit Dompet:", error);
    return NextResponse.json({ message: "Gagal ngedit dompet bos." }, { status: 500 });
  }
}