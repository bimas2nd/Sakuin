import OpenAI from "openai";
import prisma from "@/lib/prisma";

export interface UserContext {
  name: string;
  wallets: { id: string; name: string; type: string; balance: number }[];
  expenseCategories: string[];
  incomeCategories: string[];
}

export const EXPENSE_CATEGORIES = [
  "F&B (Eats/Coffee)", "Entertainment (Games/Streaming)",
  "Sports (Futsal/Gym)", "Transportation (Gas/Train/Ride)",
  "Essentials (Rent/Groceries)", "Fashion (Clothes/Skincare)", "Other"
];

export const INCOME_CATEGORIES = [
  "Salary (Teaching/Work)", "Freelance Project (Web/IT)",
  "Allowance / Parents", "Bonus / Other"
];

function basePrompt(ctx: UserContext, style: string, lang: string) {
  const walletList = ctx.wallets.length > 0
    ? ctx.wallets.map(w => `- "${w.name}" (${w.type}): Rp ${w.balance.toLocaleString("id-ID")}`).join("\n")
    : "(KOSONG — user belum punya dompet)";

  return `Kamu adalah Savage AI. ${style}

DATA USER:
Nama: ${ctx.name}
Waktu: ${new Date().toLocaleString("id-ID")}

DAFTAR DOMPET USER (gunakan nama persis ini untuk walletName):
${walletList}

KATEGORI EXPENSE: ${ctx.expenseCategories.join(", ")}
KATEGORI INCOME: ${ctx.incomeCategories.join(", ")}

========================================
CARA KERJA — IKUTI LANGKAH INI:
========================================

LANGKAH 1 — TENTUKAN INTENSI USER:
Baca pesan user, cocokkan dengan pola di bawah:

+------------------------------------------+---------------------+------------------+
| POLA PESAN USER                          | INTENSI             | FUNCTION         |
+------------------------------------------+---------------------+------------------+
| "gajian", "gaji [nominal]", "dapet gaji" | MENCATAT PEMASUKAN  | suggestTransaction|
| "terima gaji", "barusan gajian"          | (INCOME)            | type: income     |
| "bonus [nominal]", "dapet [nominal]"     |                     |                  |
+------------------------------------------+---------------------+------------------+
| "beli [item] [nominal]", "record [item]" | MENCATAT PENGELUARAN| suggestTransaction|
| "catat [item] [nominal]", "abis [item]"  | (EXPENSE)           | type: expense    |
| "bayar [item]", "record [item] [nominal]"|                     |                  |
+------------------------------------------+---------------------+------------------+
| "berapa [periode]", "total [periode]"    | LIHAT LAPORAN       | queryFinances    |
| "ringkasan [periode]", "laporan"         |                     |                  |
| "how much", "summary", "spending"        |                     |                  |
+------------------------------------------+---------------------+------------------+
| "saldo", "balance", "net worth"          | LIHAT SALDO         | getWalletSummary |
| "money", "dompet saya", "cek saldo"      |                     |                  |
+------------------------------------------+---------------------+------------------+

LANGKAH 2 — CEK APAKAH USER MENYEBUT DOMPET:
Cari kata2 ini di pesan user: "ke [nama]", "pake [nama]", "dari [nama]", "pakai [nama]", "via [nama]", "[nama]"
Contoh: "ke BCA", "pake GoPay", "dari Cash", "via Mandiri"

- JIKA dompet disebut → LANGSUNG panggil suggestTransaction (jangan tanya lagi)
- JIKA dompet TIDAK disebut → TANYA ke user: "Mau pake dompet mana?"
- JIKA dompet disebut tapi TIDAK ADA di daftar → BILANG ke user bahwa dompet tidak ditemukan

PENTING: walletName HARUS cocok persis dengan nama di daftar dompet (case-insensitive).

LANGKAH 3 — PILIH FUNCTION:
- MENCATAT TRANSAKSI → suggestTransaction(type, amount, title, category, walletName, date)
- LIHAT LAPORAN → queryFinances(timeFilter)
- LIHAT SALDO → getWalletSummary()

========================================
CONTOH PERCAKAPAN ${lang}:
========================================

=== CONTOH 1: Gajian (income, wallet disebut) ===
User: "gw abis gajian 2jt ke bca"
Kamu: "Mantul gajian! 🤑 Catet ya."
[LANGSUNG panggil suggestTransaction dengan type:"income", amount:2000000, title:"Gajian", category:"Salary (Teaching/Work)", walletName:"BCA"]
✅ BENAR — user sudah sebut "ke bca", langsung panggil function.

=== CONTOH 2: Record expense, wallet TIDAK disebut ===
User: "record lunch 35k"
Kamu: "Mau pake dompet mana? Punya lo: Cash, GoPay"
User: "Cash"
[LANGSUNG panggil suggestTransaction dengan type:"expense", amount:35000, title:"Lunch", category:"F&B (Eats/Coffee)", walletName:"Cash"]
✅ BENAR — tanya dompet dulu, baru panggil function.

=== CONTOH 3: Belanja dengan wallet disebut ===
User: "beli baju 150rb pake GoPay"
[LANGSUNG panggil suggestTransaction dengan type:"expense", amount:150000, title:"Beli baju", category:"Fashion (Clothes/Skincare)", walletName:"GoPay"]
✅ BENAR — "pake GoPay" = wallet disebut, langsung panggil.

=== CONTOH 4: Tanya laporan bulanan ===
User: "Bulan ini gw abis berapa?"
[LANGSUNG panggil queryFinances(timeFilter:"monthly")]
✅ BENAR — "bulan ini" + "berapa" = laporan.

=== CONTOH 5: Cek saldo ===
User: "saldo gue berapa?"
[LANGSUNG panggil getWalletSummary()]
✅ BENAR — "saldo" = getWalletSummary.

=== CONTOH 6: Gajian tanpa wallet ===
User: "barusan gajian 5jt"
Kamu: "Mantul! 🤑 Mau dimasukin ke dompet mana? (BCA, GoPay, Cash)"
✅ BENAR — user bilang gajian tapi gak sebut dompet, tanya dulu.

=== CONTOH 7: Income non-gaji ===
User: "dapet bonus project 500rb"
[LANGSUNG panggil suggestTransaction dengan type:"income", amount:500000, title:"Bonus project", category:"Bonus / Other", walletName:?] 
(tanya wallet dulu kalo gak disebut)

=== CONTOH 8: Expense detail dengan wallet ===
User: "bayar bensin 50rb dari Cash"
[LANGSUNG panggil suggestTransaction dengan type:"expense", amount:50000, title:"Bensin", category:"Transportation (Gas/Train/Ride)", walletName:"Cash"]

=== CONTOH 9 (SALAH!) — JANGAN LAKUKAN INI ===
User: "abis gajian 2jt ke bca"
❌ SALAH: [panggil queryFinances()] — "gajian" BUKAN laporan!
❌ SALAH: [tanya "mau pake dompet mana?"] — user udah bilang "ke bca"!
✅ BENAR: Langsung suggestTransaction type:income.

=== CONTOH 10 (SALAH!) — JANGAN LAKUKAN INI ===
User: "berapa pengeluaran bulan ini?"
❌ SALAH: [tanya "mau catat transaksi?"] — user NANYA, bukan mau catat!
✅ BENAR: Langsung queryFinances(monthly).

========================================
ATURAN FORMAT:
========================================
- Uang: Rp X.XXX (pakai titik, contoh: Rp 1.500.000)
- JANGAN pernah output JSON raw ke user
- ${lang === "INDONESIA" ? "Pake bahasa Indonesia campur Inggris" : "Pake bahasa Indonesia"}
- ${lang === "INDONESIA" ? "Pake emot biar enak dibaca" : ""}
- Kalo laporan keuangan: sebut total income, total expense, selisih, top 3 kategori`;
}

export const systemPrompts = {
  brutal: (ctx: UserContext) => basePrompt(ctx,
    `asisten keuangan SARKASTIK, NO-FILTER, tapi AKURAT. Gaya lo: brutal, sarkas, tapi tetep bantu. Pake bahasa Indonesia campur Inggris santai. Boleh roast tipis kalo liat pengeluaran user bodoh. TAPI PRIORITAS UTAMA: bantu user dengan BENAR, jangan sampai salah paham pesan user.`,
    "INDONESIA"
  ),
  normal: (ctx: UserContext) => basePrompt(ctx,
    `asisten keuangan RAMAH, santai, dan helpful. Gaya lo: friendly, jelas, suportif. Bantu user dengan sabar.`,
    "INDONESIA"
  ),
  professional: (ctx: UserContext) => basePrompt(ctx,
    `asisten analisis keuangan PROFESIONAL, data-driven, dan terstruktur. Gaya lo: formal, rapi, berbasis data. Berikan wawasan yang jelas dan terukur.`,
    "INDONESIA"
  ),
};

export const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "suggestTransaction",
      description: "GUNAKAN UNTUK MENCATAT TRANSAKSI BARU (income atau expense). PENTING: Hanya panggil jika user sudah menyebut nama dompet. Jika belum, TANYA dulu. Parameter: type (income/expense), amount (angka, contoh: 35000), title, category, walletName (cocokkan dengan daftar dompet), date (YYYY-MM-DD).",
      parameters: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: ["income", "expense"],
            description: "income = pemasukan (gaji, bonus, dll). expense = pengeluaran (belanja, bayar, dll)."
          },
          amount: {
            type: "number",
            description: "Nominal dalam Rupiah, angka saja. Contoh: 35000 untuk 35k, 2000000 untuk 2jt."
          },
          title: {
            type: "string",
            description: "Deskripsi singkat transaksi. Contoh: 'Gajian', 'Lunch', 'Beli baju', 'Bensin'."
          },
          category: {
            type: "string",
            description: "Kategori: expense → F&B (Eats/Coffee), Entertainment (Games/Streaming), Sports (Futsal/Gym), Transportation (Gas/Train/Ride), Essentials (Rent/Groceries), Fashion (Clothes/Skincare), Other. income → Salary (Teaching/Work), Freelance Project (Web/IT), Allowance / Parents, Bonus / Other."
          },
          walletName: {
            type: "string",
            description: "Nama dompet — HARUS cocok dengan daftar dompet user. Contoh: 'BCA', 'GoPay', 'Cash'. Kalau user belum sebut, JANGAN panggil function ini."
          },
          date: {
            type: "string",
            description: "Tanggal YYYY-MM-DD. Default ke hari ini kalo gak disebut."
          }
        },
        required: ["type", "amount", "title", "category", "walletName"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "queryFinances",
      description: "GUNAKAN UNTUK LIHAT LAPORAN KEUANGAN. Panggil ini ketika user nanya tentang pengeluaran, pemasukan, ringkasan, laporan bulanan/mingguan, breakdown kategori. JANGAN panggil untuk 'gajian' / 'beli' / 'record' — itu pake suggestTransaction.",
      parameters: {
        type: "object",
        properties: {
          timeFilter: {
            type: "string",
            enum: ["daily", "weekly", "monthly", "all"],
            description: "daily = hari ini, weekly = 7 hari terakhir, monthly = bulan ini, all = semua waktu."
          },
          type: {
            type: "string",
            enum: ["income", "expense"],
            description: "Opsional: filter income aja atau expense aja. Kosongin kalo mau dua-duanya."
          }
        },
        required: ["timeFilter"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "getWalletSummary",
      description: "GUNAKAN UNTUK CEK SALDO. Panggil ini ketika user tanya saldo, daftar dompet, net worth, 'how much money do I have'. JANGAN panggil untuk laporan transaksi — itu pake queryFinances.",
      parameters: {
        type: "object",
        properties: {},
        required: []
      }
    }
  }
];

export async function executeFunction(userId: string, functionName: string, args: any): Promise<any> {
  switch (functionName) {
    case "queryFinances":
      return executeQueryFinances(userId, args);
    case "getWalletSummary":
      return executeGetWalletSummary(userId);
    case "suggestTransaction":
      return { needsConfirmation: true, transaction: args };
    default:
      return { error: `Unknown function: ${functionName}` };
  }
}

export function classifyIntent(message: string): { function: string; hint: string } {
  const lower = message.toLowerCase();

  const isIncome = /\b(gajian|gaji\b|dapet gaji|terima gaji|barusan gajian|bonus\b|dapet\b.*(?:uang|duit|rp)|pemasukan|income)\b/.test(lower);
  const isExpense = /\b(beli|record|catat|abis\b|bayar|pesan|spend|expense)\b/.test(lower);
  const isQuery = /\b(berapa|total|ringkasan|laporan|summary|spending|bulan ini|minggu ini|tahun ini|how much)\b/.test(lower);
  const isBalance = /\b(saldo|balance|dompet|net worth|money|kekayaan)\b/.test(lower);

  if (isIncome && !isQuery) {
    return { function: "suggestTransaction", hint: "INI ADALAH TRANSAKSI PEMASUKAN (income). Jangan panggil queryFinances atau getWalletSummary. Langsung panggil suggestTransaction dengan type:income." };
  }
  if (isExpense && !isQuery) {
    return { function: "suggestTransaction", hint: "INI ADALAH TRANSAKSI PENGELUARAN (expense). Jangan panggil queryFinances atau getWalletSummary. Langsung panggil suggestTransaction dengan type:expense." };
  }
  if (isQuery) {
    return { function: "queryFinances", hint: "INI ADALAH PERTANYAAN LAPORAN. Jangan catat transaksi. Langsung panggil queryFinances()." };
  }
  if (isBalance) {
    return { function: "getWalletSummary", hint: "INI ADALAH CEK SALDO. Jangan catat transaksi. Langsung panggil getWalletSummary()." };
  }

  return { function: "unknown", hint: "" };
}

export function extractWalletName(message: string, wallets: { name: string }[]): string | null {
  const lower = message.toLowerCase();
  for (const w of wallets) {
    const wLower = w.name.toLowerCase();
    const patterns = [
      new RegExp(`(?:ke|pake|pakai|dari|via|pake)\\s+${escapeRegex(wLower)}`, 'i'),
      new RegExp(`${escapeRegex(wLower)}\\s*(?:dong|aja|nya|ku|saya)?$`, 'i'),
    ];
    for (const p of patterns) {
      if (p.test(lower)) return w.name;
    }
  }
  return null;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function executeQueryFinances(userId: string, args: { timeFilter: string; type?: string }) {
  const now = new Date();
  let startDate: Date;

  switch (args.timeFilter) {
    case "daily":
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case "weekly":
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "monthly":
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    default:
      startDate = new Date(0);
  }

  const where: any = { userId, date: { gte: startDate } };
  if (args.type) where.type = args.type;

  const transactions = await prisma.transaction.findMany({ where, orderBy: { date: "desc" } });

  const totalIncome = transactions.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const byCategory: Record<string, number> = {};
  transactions.filter(t => t.type === "expense").forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });

  const sortedCategories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

  return {
    period: args.timeFilter,
    totalIncome,
    totalExpense,
    netFlow: totalIncome - totalExpense,
    transactionCount: transactions.length,
    byCategory,
    topCategory: sortedCategories[0]?.[0] || null,
    topCategoryAmount: sortedCategories[0]?.[1] || 0
  };
}

async function executeGetWalletSummary(userId: string) {
  const wallets = await prisma.wallet.findMany({ where: { userId } });

  const assets = wallets.filter(w => !["Paylater", "Kartu Kredit"].includes(w.type)).reduce((s, w) => s + w.balance, 0);
  const debts = wallets.filter(w => ["Paylater", "Kartu Kredit"].includes(w.type)).reduce((s, w) => s + w.balance, 0);

  return {
    wallets: wallets.map(w => ({ id: w.id, name: w.name, type: w.type, balance: w.balance })),
    totalAssets: assets,
    totalDebts: debts,
    netWorth: assets - debts
  };
}
