import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import prisma from "@/lib/prisma";

export const dynamic = 'force-dynamic'; 

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });
    }

    const transactions = await prisma.transaction.findMany({
      where: { userId: session.user.id },
      orderBy: { date: 'desc' }, 
      include: { wallet: true } 
    });

    return NextResponse.json(transactions, { status: 200 });
  } catch (error) {
    console.error("ERROR GET TRANSAKSI:", error);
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
    const { walletId, targetWalletId, type, amount, title, category, date } = body;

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
        date: new Date(date)
      }
    });

    return NextResponse.json(newTx, { status: 201 });

  } catch (error) {
    console.error("Gagal nyimpen transaksi:", error);
    return NextResponse.json({ message: "Server ngambek bos." }, { status: 500 });
  }
}