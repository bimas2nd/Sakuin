import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const DEMO_EMAIL = "demo@sakuin.id";
const DEMO_USERNAME = "demo";
const DEMO_PASSWORD = "demo12345";
const DEMO_NAME = "Rizky Januar";

const WALLETS = [
  { name: "BCA Gaji", type: "Bank", balance: 3200000 },
  { name: "GoPay Jajan", type: "e-Wallet", balance: 150000 },
  { name: "SPaylater", type: "Paylater", balance: 850000, limit: 5000000, dueDate: "25" },
  { name: "Dompet Kulit", type: "Tunai", balance: 250000 },
  { name: "OVO", type: "e-Wallet", balance: 400000 },
];

const DEFAULT_CATEGORIES = [
  { name: "Gaji", type: "income" },
  { name: "Freelance", type: "income" },
  { name: "Makan & Minum", type: "expense" },
  { name: "Transport", type: "expense" },
  { name: "Hiburan", type: "expense" },
  { name: "Belanja", type: "expense" },
  { name: "Tagihan & Kos", type: "expense" },
  { name: "Lainnya", type: "expense" },
];

const FOOD_TITLES = ["Pecel Lele", "Warteg", "Nasi Padang", "Mie Gacoan", "Ayam Geprek", "Bakso Mas Joko", "Sate Padang"];
const TRANSPORT_TITLES = ["Gojek", "KRL Commuter", "Grab Car", "Transjakarta"];
const HANG_TITLES = ["Nongkrong Senopati (Maksain)", "Nonton Bioskop", "Cafe Kemang", "Billiard Bareng"];

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function GET() {
  try {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ message: "Not found" }, { status: 404 });
    }

    // 1. UPSERT USER "USER BIASA" (alur register + verifikasi normal)
    let user = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
    if (!user) {
      user = await prisma.user.findUnique({ where: { username: DEMO_USERNAME } });
    }

    const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);
    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          name: DEMO_NAME,
          emailVerified: new Date(),
          password: hashedPassword,
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          name: DEMO_NAME,
          username: DEMO_USERNAME,
          email: DEMO_EMAIL,
          password: hashedPassword,
          emailVerified: new Date(),
        },
      });
    }

    const userId = user.id;

    // 2. RESET DATA LAMA (idempotent, nggak nyentuh user lain)
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.wallet.deleteMany({ where: { userId } });
    await prisma.category.deleteMany({ where: { userId } });

    // 3. BIKIN DOMPET
    const wallets = new Map<string, { id: string }>();
    for (const w of WALLETS) {
      const created = await prisma.wallet.create({
        data: { userId, ...w },
      });
      wallets.set(w.name, created);
    }
    const bca = wallets.get("BCA Gaji")!;
    const gopay = wallets.get("GoPay Jajan")!;
    const spaylater = wallets.get("SPaylater")!;

    // 4. GENERATOR TRANSAKSI 6 BULAN (180 HARI)
    const transactions: {
      userId: string;
      walletId: string;
      type: string;
      amount: number;
      title: string;
      category: string;
      date: Date;
    }[] = [];
    const now = new Date();
    const DAYS = 180;

    for (let i = DAYS; i >= 0; i--) {
      const currentDate = new Date(now);
      currentDate.setDate(now.getDate() - i);
      const day = currentDate.getDate();
      const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;

      // GAJIAN SETIAP TANGGAL 25
      if (day === 25) {
        transactions.push({
          userId, walletId: bca.id, type: "income", amount: 5500000,
          title: "Gajian Alhamdulillah", category: "Gaji", date: new Date(currentDate),
        });
      }

      // BAYAR KOS & LISTRIK SETIAP TANGGAL 26
      if (day === 26) {
        transactions.push({
          userId, walletId: bca.id, type: "expense", amount: 1500000,
          title: "Bayar Kos Ibu Galak", category: "Tagihan & Kos", date: new Date(currentDate),
        });
        transactions.push({
          userId, walletId: bca.id, type: "expense", amount: 250000,
          title: "Token Listrik", category: "Tagihan & Kos", date: new Date(currentDate),
        });
      }

      // KULINER AKHIR BULAN TANGGAL 27
      if (day === 27) {
        transactions.push({
          userId, walletId: gopay.id, type: "expense", amount: rand(150000, 300000),
          title: "Kuliner Akhir Bulan", category: "Makan & Minum", date: new Date(currentDate),
        });
      }

      // PENGELUARAN HARIAN (MAKAN)
      transactions.push({
        userId, walletId: gopay.id, type: "expense", amount: rand(30000, 80000),
        title: pick(FOOD_TITLES), category: "Makan & Minum", date: new Date(currentDate),
      });

      // TRANSPORT (KECUALI WEEKEND)
      if (!isWeekend) {
        transactions.push({
          userId, walletId: gopay.id, type: "expense", amount: rand(15000, 35000),
          title: pick(TRANSPORT_TITLES), category: "Transport", date: new Date(currentDate),
        });
      }

      // HIBURAN WEEKEND
      if (isWeekend) {
        transactions.push({
          userId, walletId: bca.id, type: "expense", amount: rand(100000, 300000),
          title: pick(HANG_TITLES), category: "Hiburan", date: new Date(currentDate),
        });
      }

      // KHILAF PAYLATER SETIAP TANGGAL 15
      if (day === 15) {
        transactions.push({
          userId, walletId: spaylater.id, type: "expense", amount: rand(300000, 600000),
          title: pick(["Beli Sepatu / Baju", "Gadget Aksesoris", "Belanja Online"]),
          category: "Belanja", date: new Date(currentDate),
        });
      }

      // PINDAH DANA BCA KE GOPAY (TRANSFER) TANGGAL 10 & 20
      if (day === 10 || day === 20) {
        transactions.push({
          userId, walletId: bca.id, type: "transfer", amount: 500000,
          title: "Pindah Dana ke GoPay", category: "Transfer", date: new Date(currentDate),
        });
      }

      // PINDAH DANA BCA KE OVO (TRANSFER) TANGGAL 17
      if (day === 17) {
        transactions.push({
          userId, walletId: bca.id, type: "transfer", amount: 300000,
          title: "Pindah Dana ke OVO", category: "Transfer", date: new Date(currentDate),
        });
      }

      // BAYAR SPaylater (TRANSFER LUNASIN KHILAF TANGGAL 15) TANGGAL 28
      if (day === 28) {
        transactions.push({
          userId, walletId: bca.id, type: "transfer", amount: 425000,
          title: "Bayar SPaylater", category: "Transfer", date: new Date(currentDate),
        });
      }

      // BAYARAN FREELANCE SESEKALI (TANGGAL 5, KELIPATAN 2 BULAN)
      if (day === 5 && (i % 60 === 0)) {
        transactions.push({
          userId, walletId: bca.id, type: "income", amount: rand(1200000, 2000000),
          title: "Bayaran Freelance Web", category: "Freelance", date: new Date(currentDate),
        });
      }
    }

    // 5. SIMPAN SEMUA TRANSAKSI
    await prisma.transaction.createMany({ data: transactions });

    // 6. BIKIN CATEGORY DEFAULT
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map(c => ({ userId, ...c })),
    });

    return NextResponse.json({
      message: "BERHASIL! Akun demo 'Rizky Januar' (user biasa) udah dibuat + data 6 bulan masuk.",
      credentials: {
        name: DEMO_NAME,
        username: DEMO_USERNAME,
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
      },
      total_transaksi: transactions.length,
      total_wallet: WALLETS.length,
      total_category: DEFAULT_CATEGORIES.length,
    }, { status: 200 });

  } catch (error) {
    console.error("Gagal seed demo:", error);
    return NextResponse.json({ message: "Gagal seed demo." }, { status: 500 });
  }
}
