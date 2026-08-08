import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ message: "Not found" }, { status: 404 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }

    const userId = session.user.id;

    // 1. BERSIH-BERSIH DATA LAMA (Biar gak numpuk)
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.wallet.deleteMany({ where: { userId } });

    // 2. BIKIN DOMPET PERSONA "JANUAR"
    const bca = await prisma.wallet.create({
      data: { userId, name: "BCA Gaji", type: "Bank", balance: 3200000 }
    });
    const gopay = await prisma.wallet.create({
      data: { userId, name: "GoPay Jajan", type: "e-Wallet", balance: 150000 }
    });
    const spaylater = await prisma.wallet.create({
      data: { userId, name: "SPaylater", type: "Paylater", balance: 850000, limit: 5000000, dueDate: "25" }
    });
    const tunai = await prisma.wallet.create({
      data: { userId, name: "Dompet Kulit", type: "Tunai", balance: 250000 }
    });

    // 3. GENERATOR TRANSAKSI 3 BULAN KEBELAKANG (90 HARI)
    const transactions = [];
    const now = new Date();
    
    for (let i = 90; i >= 0; i--) {
      const currentDate = new Date(now);
      currentDate.setDate(now.getDate() - i);
      const day = currentDate.getDate();
      const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;

      // GAJIAN SETIAP TANGGAL 25 ATAU 1
      if (day === 25) {
        transactions.push({
          userId, walletId: bca.id, type: "income", amount: 5500000,
          title: "Gajian Alhamdulillah", category: "Gaji", date: new Date(currentDate)
        });
      }

      // BAYAR KOS & LISTRIK SETIAP TANGGAL 26
      if (day === 26) {
        transactions.push({
          userId, walletId: bca.id, type: "expense", amount: 1500000,
          title: "Bayar Kos Ibu Galak", category: "Tagihan & Kos", date: new Date(currentDate)
        });
        transactions.push({
          userId, walletId: bca.id, type: "expense", amount: 250000,
          title: "Token Listrik", category: "Tagihan & Kos", date: new Date(currentDate)
        });
      }

      // PENGELUARAN HARIAN (MAKAN)
      const makanAmount = Math.floor(Math.random() * (80000 - 30000 + 1) + 30000);
      transactions.push({
        userId, walletId: gopay.id, type: "expense", amount: makanAmount,
        title: ["Pecel Lele", "Warteg", "Nasi Padang", "Mie Gacoan", "Ayam Geprek"][Math.floor(Math.random() * 5)], 
        category: "Makan & Minum", date: new Date(currentDate)
      });

      // TRANSPORT (KECUALI WEEKEND)
      if (!isWeekend) {
        transactions.push({
          userId, walletId: gopay.id, type: "expense", amount: 25000,
          title: "Gojek / KRL", category: "Transport", date: new Date(currentDate)
        });
      }

      // HIBURAN WEEKEND (NONGKRONG / NGUDUD)
      if (isWeekend) {
        transactions.push({
          userId, walletId: bca.id, type: "expense", amount: Math.floor(Math.random() * (300000 - 100000 + 1) + 100000),
          title: "Nongkrong Senopati (Maksain)", category: "Hiburan", date: new Date(currentDate)
        });
      }

      // KHILAF PAYLATER (RANDOM DI PERTENGAHAN BULAN)
      if (day === 15 && i > 30) {
        transactions.push({
          userId, walletId: spaylater.id, type: "expense", amount: 425000,
          title: "Beli Sepatu / Baju", category: "Belanja", date: new Date(currentDate)
        });
      }
      
      // SUNTIKAN DANA DARI BCA KE GOPAY KALO DOMPET UDAH MAU KERING (Simulasi Topup)
      if (day === 10 || day === 20) {
          transactions.push({
            userId, walletId: gopay.id, type: "income", amount: 500000,
            title: "Topup GoPay", category: "Lainnya", date: new Date(currentDate)
          });
      }
    }

    // Eksekusi Simpan Ribuan Data ke Database
    await prisma.transaction.createMany({ data: transactions });

    return NextResponse.json({ 
      message: "BERHASIL! Data persona Januar selama 3 bulan udah masuk ke akun lu.",
      total_transaksi: transactions.length 
    }, { status: 200 });

  } catch (error) {
    console.error("Gagal nyuntik data:", error);
    return NextResponse.json({ message: "Gagal nyuntik data." }, { status: 500 });
  }
}