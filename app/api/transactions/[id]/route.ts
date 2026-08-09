import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// HELPER: Logika Kalkulasi Saldo
const getBalanceModifier = (type: string, amount: number, isDebtWallet: boolean, isReversing: boolean = false) => {
  let modifier = 0;
  if (isDebtWallet) {
    modifier = type === 'expense' ? amount : -amount;
  } else {
    modifier = type === 'expense' ? -amount : amount;
  }
  return isReversing ? -modifier : modifier; 
};

// =====================================
// 1. FUNGSI MENGHAPUS TRANSAKSI (DELETE)
// =====================================
// PERBAIKAN: Tipe data params diubah jadi Promise
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });

    // PERBAIKAN: params sekarang harus di-await!
    const resolvedParams = await params;
    const txId = resolvedParams.id;

    await prisma.$transaction(async (tx) => {
      const oldTx = await tx.transaction.findUnique({ 
        where: { id: txId, userId: session.user.id },
        include: { wallet: true }
      });

      if (!oldTx) throw new Error("Transaksi nggak ketemu");

      const isDebt = ['Paylater', 'Kartu Kredit'].includes(oldTx.wallet.type);
      const reverseAmount = getBalanceModifier(oldTx.type, oldTx.amount, isDebt, true);

      await tx.wallet.update({
        where: { id: oldTx.walletId },
        data: { balance: { increment: reverseAmount } }
      });

      await tx.transaction.delete({ where: { id: txId } });
    });

    return NextResponse.json({ message: "Transaksi berhasil dilenyapkan!" }, { status: 200 });
  } catch (error) {
    console.error("ERROR DELETE:", error);
    return NextResponse.json({ message: "Gagal menghapus data" }, { status: 500 });
  }
}

// =====================================
// 2. FUNGSI MENGEDIT TRANSAKSI (PUT)
// =====================================
// PERBAIKAN: Tipe data params diubah jadi Promise
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ message: "Woy login dulu!" }, { status: 401 });

    // PERBAIKAN: params sekarang harus di-await!
    const resolvedParams = await params;
    const txId = resolvedParams.id;
    
    const body = await req.json();
    const { walletId, type, amount, title, category, date } = body;

    await prisma.$transaction(async (tx) => {
      // 1. Ambil catatan yang lama
      const oldTx = await tx.transaction.findUnique({
        where: { id: txId, userId: session.user.id },
        include: { wallet: true }
      });
      if (!oldTx) throw new Error("Transaksi nggak ketemu");

      // 2. REVERSE: Balikin efek saldo di dompet yang LAMA
      const oldIsDebt = ['Paylater', 'Kartu Kredit'].includes(oldTx.wallet.type);
      const reverseAmount = getBalanceModifier(oldTx.type, oldTx.amount, oldIsDebt, true);

      await tx.wallet.update({
        where: { id: oldTx.walletId },
        data: { balance: { increment: reverseAmount } }
      });

      // 3. APPLY: Terapin efek saldo yang baru ke dompet yang BARU DIPILIH
      // FIX SECURITY: cek userId biar gak bisa pindahin ke dompet orang lain (IDOR)
      const newWallet = await tx.wallet.findFirst({ where: { id: walletId, userId: session.user.id } });
      if (!newWallet) throw new Error("Dompet baru nggak ketemu");

      const newIsDebt = ['Paylater', 'Kartu Kredit'].includes(newWallet.type);
      const applyAmount = getBalanceModifier(type, amount, newIsDebt, false);

      await tx.wallet.update({
        where: { id: walletId },
        data: { balance: { increment: applyAmount } }
      });

      // 4. Simpan update-an data catatannya
      await tx.transaction.update({
        where: { id: txId },
        data: {
          walletId, type, amount, title, category, date: new Date(date)
        }
      });
    });

    return NextResponse.json({ message: "Catatan berhasil diupdate!" }, { status: 200 });
  } catch (error) {
    console.error("ERROR PUT:", error);
    return NextResponse.json({ message: "Gagal update data" }, { status: 500 });
  }
}