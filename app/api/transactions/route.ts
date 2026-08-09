import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getLocalDateKey, isAllowedImageUrl } from "@/lib/utils";

export const dynamic = 'force-dynamic'; 

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });
    }

    const transactions = await prisma.transaction.findMany({
      where: { userId: session.user.id },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], 
      include: { wallet: true } 
    });

    return NextResponse.json(transactions, { status: 200 });
  } catch (error) {
    console.error("API: ERROR GET TRANSAKSI:", error);
    return NextResponse.json({ message: "Gagal narik data." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Login dulu bos!" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const { walletId, targetWalletId, type, amount, title, category, date, receiptUrl } = body;

    // FIX SECURITY: validasi input
    if (!["income", "expense", "transfer"].includes(type)) {
      return NextResponse.json({ message: "Type harus income, expense, atau transfer." }, { status: 400 });
    }
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 1_000_000_000) {
      return NextResponse.json({ message: "Nominal transaksi tidak valid." }, { status: 400 });
    }
    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ message: "Judul transaksi wajib diisi." }, { status: 400 });
    }

    const safeDate = date && !isNaN(new Date(date).getTime()) ? date : getLocalDateKey();

    // FIX SECURITY (SSRF): receiptUrl hanya boleh dari Supabase Storage
    const safeReceiptUrl = isAllowedImageUrl(receiptUrl) ? receiptUrl : null;

    // Cek Dompet Asal dulu bos
    const sourceWallet = await prisma.wallet.findUnique({ where: { id: walletId, userId } });
    if (!sourceWallet) return NextResponse.json({ message: "Sarang asal ga ketemu!" }, { status: 404 });
    const isSourceDebt = ['Paylater', 'Kartu Kredit'].includes(sourceWallet.type);

    // FIX SECURITY: target wallet untuk transfer harus milik user yang sama
    if (type === "transfer" && targetWalletId) {
      const ownedTarget = await prisma.wallet.findUnique({ where: { id: targetWalletId, userId } });
      if (!ownedTarget) return NextResponse.json({ message: "Sarang tujuan ga ketemu!" }, { status: 404 });
    }

    // LOGIKA 1: PINDAH KANDANG (TRANSFER)
    if (type === 'transfer') {
      const destWallet = await prisma.wallet.findUnique({ where: { id: targetWalletId, userId } });
      if (!destWallet) return NextResponse.json({ message: "Sarang tujuan ga ketemu!" }, { status: 404 });
      const isDestDebt = ['Paylater', 'Kartu Kredit'].includes(destWallet.type);

      // A. Kurangi saldo/tambah utang dari dompet ASAL
      await prisma.wallet.update({
        where: { id: walletId },
        data: { balance: isSourceDebt ? { increment: numAmount } : { decrement: numAmount } }
      });
      
      // B. Tambahin saldo/KURANGI UTANG ke dompet TUJUAN
      await prisma.wallet.update({
        where: { id: targetWalletId },
        data: { balance: isDestDebt ? { decrement: numAmount } : { increment: numAmount } }
      });
    } 
    
    // LOGIKA 2: PEMASUKAN (INCOME)
    else if (type === 'income') {
      await prisma.wallet.update({
        where: { id: walletId },
        data: { balance: isSourceDebt ? { decrement: numAmount } : { increment: numAmount } }
      });
    } 
    
    // LOGIKA 3: PENGELUARAN (EXPENSE)
    else {
      await prisma.wallet.update({
        where: { id: walletId },
        data: { balance: isSourceDebt ? { increment: numAmount } : { decrement: numAmount } }
      });
    }

    // Catat history
    const newTx = await prisma.transaction.create({
      data: {
        userId, walletId, type, amount: numAmount, title,
        category: type === "transfer" ? "Transfer" : category,
        date: new Date(safeDate.length === 10 ? safeDate + "T00:00:00" : safeDate),
        receiptUrl: safeReceiptUrl
      }
    });

    return NextResponse.json(newTx, { status: 201 });

  } catch (error) {
    console.error("Gagal nyimpen transaksi:", error);
    return NextResponse.json({ message: "Server ngambek bos." }, { status: 500 });
  }
}