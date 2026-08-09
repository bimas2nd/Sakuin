import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth"; // FIX: Import dari lib/auth
import prisma from "@/lib/prisma";

export const dynamic = 'force-dynamic'; 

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

    // FIX SECURITY: validasi input
    if (typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ message: "Nama dompet wajib diisi." }, { status: 400 });
    }
    const WALLET_TYPES = ["Tunai", "Bank", "e-Wallet", "Paylater", "Kartu Kredit"];
    if (!WALLET_TYPES.includes(type)) {
      return NextResponse.json({ message: "Tipe dompet tidak valid." }, { status: 400 });
    }
    const numBalance = balance == null || balance === "" ? 0 : Number(balance);
    if (!Number.isFinite(numBalance) || numBalance < 0 || numBalance > 1_000_000_000_000) {
      return NextResponse.json({ message: "Saldo awal tidak valid." }, { status: 400 });
    }
    const numLimit = limit == null || limit === "" ? null : Number(limit);
    if (numLimit !== null && (!Number.isFinite(numLimit) || numLimit < 0 || numLimit > 1_000_000_000_000)) {
      return NextResponse.json({ message: "Limit tidak valid." }, { status: 400 });
    }

    const newWallet = await prisma.wallet.create({
      data: {
        userId: session.user.id,
        name,
        type,
        category: category || null,
        balance: numBalance,
        limit: numLimit,
        dueDate: dueDate || null,
      }
    });

    return NextResponse.json(newWallet, { status: 201 });
  } catch (error) {
    console.error("Error POST Wallet:", error);
    return NextResponse.json({ message: "Gagal nyimpen sarang duit lu." }, { status: 500 });
  }
}