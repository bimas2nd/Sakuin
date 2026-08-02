import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth"; // FIX: Import dari lib/auth
import prisma from "@/lib/prisma";

export const dynamic = 'force-dynamic'; 

// ==========================================
// 1. NGAMBIL DATA DOMPET (GET)
// ==========================================
export async function GET(req: Request) {
  console.log("API: /api/wallets GET request received");
  try {
    const session = await getServerSession(authOptions);
    
    // Cek user udah login apa belum
    if (!session?.user?.id) {
      console.log("API: /api/wallets - Unauthorized, no session");
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }
    console.log("API: /api/wallets - Session found for user:", session.user.id);

    // Cari semua dompet punya user yang lagi login
    const wallets = await prisma.wallet.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' } // Urutin dari yang paling baru ditambahin
    });
    console.log("API: /api/wallets - Fetched", wallets.length, "wallets.");

    return NextResponse.json(wallets, { status: 200 });
  } catch (error) {
    console.error("API: Error GET Wallets:", error);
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
    const { name, type, category, balance, limit, dueDate } = body;

    const newWallet = await prisma.wallet.create({
      data: {
        userId: session.user.id,
        name,
        type,
        category: category || null,
        balance, 
        limit,   
        dueDate: dueDate || null,
      }
    });

    return NextResponse.json(newWallet, { status: 201 });
  } catch (error) {
    console.error("Error POST Wallet:", error);
    return NextResponse.json({ message: "Gagal nyimpen sarang duit lu." }, { status: 500 });
  }
}