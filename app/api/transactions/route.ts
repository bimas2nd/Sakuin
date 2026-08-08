import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getLocalDateKey } from "@/lib/utils";

export const dynamic = 'force-dynamic'; 

export async function GET(req: Request) {
  console.log("API: /api/transactions GET request received");
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      console.log("API: /api/transactions - Unauthorized, no session");
      return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });
    }
    console.log("API: /api/transactions - Session found for user:", session.user.id);

    const transactions = await prisma.transaction.findMany({
      where: { userId: session.user.id },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], 
      include: { wallet: true } 
    });
    console.log("API: /api/transactions - Fetched", transactions.length, "transactions.");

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

    const safeDate = date && !isNaN(new Date(date).getTime()) ? date : getLocalDateKey();

    // Cek Dompet Asal dulu bos
    const sourceWallet = await prisma.wallet.findUnique({ where: { id: walletId, userId } });
    if (!sourceWallet) return NextResponse.json({ message: "Sarang asal ga ketemu!" }, { status: 404 });
    const isSourceDebt = ['Paylater', 'Kartu Kredit'].includes(sourceWallet.type);

    // LOGIKA 1: PINDAH KANDANG (TRANSFER)
    if (type === 'transfer') {
      const destWallet = await prisma.wallet.findUnique({ where: { id: targetWalletId, userId } });
      if (!destWallet) return NextResponse.json({ message: "Sarang tujuan ga ketemu!" }, { status: 404 });
      const isDestDebt = ['Paylater', 'Kartu Kredit'].includes(destWallet.type);

      // A. Kurangi saldo/tambah utang dari dompet ASAL
      await prisma.wallet.update({
        where: { id: walletId },
        data: { balance: isSourceDebt ? { increment: amount } : { decrement: amount } }
      });
      
      // B. Tambahin saldo/KURANGI UTANG ke dompet TUJUAN
      await prisma.wallet.update({
        where: { id: targetWalletId },
        data: { balance: isDestDebt ? { decrement: amount } : { increment: amount } }
      });
    } 
    
    // LOGIKA 2: PEMASUKAN (INCOME)
    else if (type === 'income') {
      await prisma.wallet.update({
        where: { id: walletId },
        data: { balance: isSourceDebt ? { decrement: amount } : { increment: amount } }
      });
    } 
    
    // LOGIKA 3: PENGELUARAN (EXPENSE)
    else {
      await prisma.wallet.update({
        where: { id: walletId },
        data: { balance: isSourceDebt ? { increment: amount } : { decrement: amount } }
      });
    }

    // Catat history
    const newTx = await prisma.transaction.create({
      data: {
        userId, walletId, type, amount, title,
        category: type === 'transfer' ? 'Transfer' : category,
        date: new Date(safeDate.length === 10 ? safeDate + "T00:00:00" : safeDate),
        receiptUrl: receiptUrl || null
      }
    });

    return NextResponse.json(newTx, { status: 201 });

  } catch (error) {
    console.error("Gagal nyimpen transaksi:", error);
    return NextResponse.json({ message: "Server ngambek bos." }, { status: 500 });
  }
}