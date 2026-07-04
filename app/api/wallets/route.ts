import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
// Pastiin path import authOptions lu bener sesuai struktur lu ya
import { authOptions } from "@/app/api/auth/[...nextauth]/route"; 
import prisma from "@/lib/prisma";

// ==========================================
// 1. NGAMBIL DATA DOMPET (GET)
// ==========================================
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    
    // Cek user udah login apa belum
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }

    // Cari semua dompet punya user yang lagi login
    const wallets = await prisma.wallet.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' } // Urutin dari yang paling baru ditambahin
    });

    return NextResponse.json(wallets, { status: 200 });
  } catch (error) {
    console.error("Error GET Wallets:", error);
    return NextResponse.json({ message: "Server lagi ngambek, gagal narik data." }, { status: 500 });
  }
}

// ==========================================
// 2. NAMBAH DOMPET BARU (POST)
// ==========================================
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }

    const body = await req.json();
    // Tangkep 'limit' dari frontend
    const { name, type, balance, limit, dueDate } = body;

    const newWallet = await prisma.wallet.create({
      data: {
        userId: session.user.id,
        name,
        type,
        balance, // Langsung simpen
        limit,   // Langsung simpen (karena logic udah diatur di Frontend)
        dueDate: dueDate || null,
      }
    });

    return NextResponse.json(newWallet, { status: 201 });
  } catch (error) {
    console.error("Error POST Wallet:", error);
    return NextResponse.json({ message: "Gagal nyimpen sarang duit lu." }, { status: 500 });
  }
}