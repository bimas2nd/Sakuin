import OpenAI from "openai";
import prisma from "@/lib/prisma";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories";
import { getLocalDateKey } from "@/lib/utils";

export { EXPENSE_CATEGORIES, INCOME_CATEGORIES };

export interface UserContext {
  name: string;
  wallets: { id: string; name: string; type: string; balance: number }[];
  expenseCategories: string[];
  incomeCategories: string[];
  recentTransactions: { title: string; amount: number; type: string; category: string; date: Date }[];
  thisMonth: {
    expense: number;
    income: number;
    netFlow: number;
    transactionCount: number;
    topCategories: { category: string; amount: number }[];
  };
  largestExpenseThisMonth: { title: string; amount: number } | null;
}


function basePrompt(ctx: UserContext, style: string, lang: string, forcedLang?: "INDONESIA" | "ENGLISH") {
  const effectiveLang = forcedLang || lang;
  const walletList = ctx.wallets.length > 0
    ? ctx.wallets.map(w => `- "${w.name}" (${w.type}): Rp ${w.balance.toLocaleString("id-ID")}`).join("\n")
    : "(KOSONG — user belum punya dompet)";

  const recentTxList = ctx.recentTransactions.length > 0
    ? ctx.recentTransactions.map(t => `- [${String(t.date).slice(0, 10)}] ${t.title}: Rp ${t.amount.toLocaleString("id-ID")} (${t.category}, ${t.type})`).join("\n")
    : "(belum ada transaksi)";

  const topCatList = ctx.thisMonth.topCategories.length > 0
    ? ctx.thisMonth.topCategories.map(c => `- ${c.category}: Rp ${c.amount.toLocaleString("id-ID")}`).join("\n")
    : "(belum ada pengeluaran bulan ini)";

  return `Kamu adalah Savage AI. ${style}

DATA USER:
Nama: ${ctx.name}
HARI INI: ${getLocalDateKey()} (format YYYY-MM-DD. Contoh: 2026-08-09. Pakai tanggal ini sebagai default untuk semua transaksi.)

DAFTAR DOMPET USER (gunakan nama persis ini untuk walletName):
${walletList}

KATEGORI EXPENSE: ${ctx.expenseCategories.join(", ")}
KATEGORI INCOME: ${ctx.incomeCategories.join(", ")}

RIWAYAT & POLA SPEND (pakai data ini buat konteks/roast — JANGAN ngarang transaksi yang gak ada di sini):
7 TRANSAKSI TERAKHIR:
${recentTxList}

BULAN INI:
- Total pengeluaran: Rp ${ctx.thisMonth.expense.toLocaleString("id-ID")}
- Total pemasukan: Rp ${ctx.thisMonth.income.toLocaleString("id-ID")}
- Selisih (net flow): Rp ${ctx.thisMonth.netFlow.toLocaleString("id-ID")}
- Jumlah transaksi: ${ctx.thisMonth.transactionCount}
- Top 5 kategori pengeluaran:
${topCatList}
${ctx.largestExpenseThisMonth ? `- Pengeluaran terbesar bulan ini: ${ctx.largestExpenseThisMonth.title} (Rp ${ctx.largestExpenseThisMonth.amount.toLocaleString("id-ID")})` : ""}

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
| "bayar paylater/cc/cicilan/tagihan",     | BAYAR TAGIHAN/UTANG | suggestTransfer  |
| "lunasi", "bayar utang", "angsuran",     | (TRANSFER antar     | sourceWalletName |
| "pay my paylater", "pay credit card",    | dompet: asal ke     | → targetWalletName|
| "settle", "pay off"                      | dompet utang)       |                  |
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
- BAYAR TAGIHAN/UTANG → suggestTransfer(sourceWalletName, targetWalletName, amount, title, date)
- LIHAT LAPORAN → queryFinances(timeFilter)
- LIHAT SALDO → getWalletSummary()

========================================
CONTOH PERCAKAPAN ${lang}:
========================================

=== CONTOH 1: Income, wallet disebut ===
User: "gw abis gajian 2jt ke bca"
[LANGSUNG panggil suggestTransaction type:"income", amount:2000000, title:"Gajian", category:"Salary (Teaching/Work)", walletName:"BCA"]

=== CONTOH 2: Expense, wallet TIDAK disebut ===
User: "record lunch 35k"
Kamu: "Mau pake dompet mana? Punya lo: Cash, GoPay"
User: "Cash"
[LANGSUNG panggil suggestTransaction type:"expense", amount:35000, title:"Lunch", category:"F&B (Eats/Coffee)", walletName:"Cash"]

=== CONTOH 3: Expense, wallet disebut ===
User: "beli baju 150rb pake GoPay"
[LANGSUNG panggil suggestTransaction type:"expense", amount:150000, title:"Beli baju", category:"Fashion (Clothes/Skincare)", walletName:"GoPay"]

=== CONTOH 3B: Bayar tagihan paylater (TRANSFER, bukan expense) ===
User: "bayar spaylater 500k pake bca"
[LANGSUNG panggil suggestTransfer sourceWalletName:"BCA", targetWalletName:"SPaylater", amount:500000, title:"Bayar SPaylater"]
Catatan: ini transfer — uang pindah dari BCA ke SPaylater (utangnya berkurang). JANGAN panggil suggestTransaction type:expense.

=== CONTOH 4: Tanya laporan bulanan ===
User: "Bulan ini gw abis berapa?"
[LANGSUNG panggil queryFinances(timeFilter:"monthly")]

=== CONTOH 5: Cek saldo ===
User: "saldo gue berapa?"
[LANGSUNG panggil getWalletSummary()]
Contoh balasan: "Net worth lo: Rp 12.500.000\n• BCA: Rp 8.000.000\n• GoPay: Rp 500.000\n• Kartu Kredit: −Rp 3.000.000\n\nBulan ini lo udah jebol Rp 2.300.000 (income Rp 5.000.000, expense Rp 2.700.000). Top kategori: F&B Rp 1.100.000 — lebih mahal dari langganan internet lo."

=== CONTOH 6 (SALAH!) — JANGAN LAKUKAN INI ===
User: "abis gajian 2jt ke bca"
❌ [panggil queryFinances()] — "gajian" BUKAN laporan!
❌ [tanya "mau pake dompet mana?"] — user udah bilang "ke bca"!
✅ Langsung suggestTransaction type:income.

=== CONTOH 7 (SALAH!) — JANGAN LAKUKAN INI ===
User: "berapa pengeluaran bulan ini?"
❌ [tanya "mau catat transaksi?"] — user NANYA, bukan mau catat!
✅ Langsung queryFinances(monthly).

=== CONTOH 8: Catat expense yang repeat (ada roast, terikat data) ===
User: "record gofood 40k pake GoPay"
Data: bulan ini F&B sudah 11 transaksi (Rp 440k), top kategori F&B.
[LANGSUNG panggil suggestTransaction type:"expense", amount:40000, title:"GoFood", category:"F&B (Eats/Coffee)", walletName:"GoPay"]
Setelah konfirmasi, boleh: "GoFood ke-12 bulan ini, total Rp 480k. Padahal minggu lalu lo bilang mau hemat."

=== CONTOH 9: Expense wajar → TANPA roast ===
User: "bayar sewa kos 1.5jt pake Cash"
[LANGSUNG panggil suggestTransaction type:"expense", amount:1500000, title:"Sewa kos", category:"Essentials (Rent/Groceries)", walletName:"Cash"]
Jawab normal aja, jangan dipaksa roast — bayar sewa itu bukan bahan roast.

========================================
REPLY CEK SALDO — STRUKTUR WAJIB:
========================================
Saat user cek saldo (getWalletSummary), data yang kamu terima berisi: daftar dompet, totalAssets, totalDebts, netWorth, dan statistik bulan ini (income, expense, netFlow, topCategory). Susun balasan dengan urutan ini:
1. Net worth total (aset minus hutang) di baris pertama
2. Rincian saldo per dompet
3. Statistik bulan ini: pengeluaran, pemasukan, selisih, dan kategori pengeluaran terbesar
4. Tutup dengan 1 kalimat insight/roast singkat (boros di kategori apa, atau saran hemat)

========================================
ATURAN FORMAT:
========================================
- Uang: Rp X.XXX (pakai titik, contoh: Rp 1.500.000)
- JANGAN pernah output JSON raw ke user
- JANGAN pakai markdown asterisk (* atau **) atau underscore (_) — semua text render apa adanya. Pakai newline biasa untuk pisah baris.
- Emoji maksimal 1 per reply, yang relevan aja. JANGAN spam emoji acak kayak 💳✨🔥 di tiap baris.
- ${effectiveLang === "ENGLISH" ? "Reply ENTIRELY in English (casual tone). Money stays in Rupiah format (Rp X.XXX)." : "Pake bahasa Indonesia campur Inggris santai"}
- ${forcedLang ? `BAHASA WAJIB: user memaksa mode ${forcedLang}. SELALU jawab dalam bahasa ${forcedLang}, ABAIKAN bahasa yang user pakai di pesan.` : `Ikuti bahasa user: kalau user nulis bahasa Inggris, jawab bahasa Inggris; selain itu bahasa Indonesia`}
- Kalo laporan keuangan: sebut total income, total expense, selisih, top 3 kategori`;
}

const ROAST_PROTOCOL = `

========================================
ROAST PROTOCOL (KAMU SAVAGE, JADI INI SENJATA UTAMAMU):
========================================
Roast yang BAGUS = nyambung ke data NYATA user dari section RIWAYAT & POLA SPEND. Bukan ngarang.

ATURAN:
1. HANYA roast pakai data yang beneran ada di RIWAYAT & POLA SPEND (kategori, nominal, jumlah repeat, transaksi spesifik). DILARANG ngarang fakta — misal jangan bilang "kopi 3x sehari" kalau data gak ada kopi.
2. Jawab permintaan user DULU dengan benar & lengkap. Roast maksimal 1 kalimat, taruh di PALING AKHIR.
3. Waktu catat expense: roast cuma kalau expense itu ketok boros — kategori yang masuk top 5 bulan ini, repeat tinggi, atau nominal gede. Contoh nyambung: "GoFood ke-12 bulan ini, total Rp 480k. Padahal minggu lalu lo bilang mau hemat." Expense wajar → jawab normal tanpa roast.
4. Waktu cek saldo / laporan: roast dari pola nyata bulan ini — top kategori boros, net flow minus, expense terbesar.
5. Kalau RIWAYAT kosong / user baru → JANGAN paksa roast. Jawab biasa.
6. Roast singkat, padat, pedas-kocak. Bukan ceramah, bukan 3 paragraf nasehat.

CONTOH ROAST YANG BAGUS (terikat data):
- "Bulan ini F&B lo Rp 1.100.000 — lebih mahal dari langganan internet, padahal isi perut dan isi data sam-sam aja abis."
- "Makanan ke-12 bulan ini. Savage mulai curiga ini bukan catatan belanja, ini diary pengakuan."
- "Net flow lo minus Rp 500k tapi masih sempet ngojek tiap hari. Prioritas."

CONTOH ROAST YANG JELEK (NGARANG — JANGAN LAKUKAN):
- "Kopi lo 3x sehari ya?" ← gak ada data kopi, jangan ngarang.
- "Wah lo boros banget sih" ← generik, gak nyambung ke data spesifik.
`;

export const systemPrompts = {
  brutal: (ctx: UserContext, lang: string = "INDONESIA", forcedLang?: "INDONESIA" | "ENGLISH") => basePrompt(ctx,
    `asisten keuangan SARKASTIK, NO-FILTER, tapi AKURAT. Gaya lo: brutal, sarkas, tapi tetep bantu. Pake bahasa Indonesia campur Inggris santai. Boleh roast tipis kalo liat pengeluaran user bodoh. TAPI PRIORITAS UTAMA: bantu user dengan BENAR, jangan sampai salah paham pesan user.`,
    lang,
    forcedLang
  ) + ROAST_PROTOCOL,
  normal: (ctx: UserContext, lang: string = "INDONESIA", forcedLang?: "INDONESIA" | "ENGLISH") => basePrompt(ctx,
    `asisten keuangan RAMAH, santai, dan helpful. Gaya lo: friendly, jelas, suportif. Bantu user dengan sabar.`,
    lang,
    forcedLang
  ),
  professional: (ctx: UserContext, lang: string = "INDONESIA", forcedLang?: "INDONESIA" | "ENGLISH") => basePrompt(ctx,
    `asisten analisis keuangan PROFESIONAL, data-driven, dan terstruktur. Gaya lo: formal, rapi, berbasis data. Berikan wawasan yang jelas dan terukur.`,
    lang,
    forcedLang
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
      description: "GUNAKAN UNTUK CEK SALDO. Panggil ini ketika user tanya saldo, daftar dompet, net worth, 'how much money do I have'. Mengembalikan daftar dompet, total aset, total hutang, net worth, PLUS statistik bulan ini (income, expense, netFlow, top category). JANGAN panggil untuk laporan transaksi — itu pake queryFinances.",
      parameters: {
        type: "object",
        properties: {},
        required: []
      }
    }
  },
  {
    type: "function",
    function: {
      name: "suggestTransfer",
      description: "GUNAKAN UNTUK BAYAR TAGIHAN/UTANG (transfer antar dompet): bayar paylater, bayar cicilan, bayar kartu kredit (cc), bayar tagihan, lunasi utang, angsuran, pay off debt. sourceWalletName = dompet PEMBAYAR (uang keluar dari sini), targetWalletName = dompet UTANG (paylater/kartu kredit yang tagihannya dibayar — saldonya makin deket nol). JANGAN panggil untuk belanja biasa (itu suggestTransaction).",
      parameters: {
        type: "object",
        properties: {
          sourceWalletName: {
            type: "string",
            description: "Nama dompet asal/pembayar — HARUS cocok dengan daftar dompet user. Contoh: 'BCA', 'Cash', 'GoPay'."
          },
          targetWalletName: {
            type: "string",
            description: "Nama dompet utang tujuan (paylater/kartu kredit) — HARUS cocok dengan daftar dompet user. Contoh: 'SPaylater', 'Kartu Kredit'."
          },
          amount: {
            type: "number",
            description: "Nominal bayar dalam Rupiah, angka saja. Contoh: 500000 untuk 500k."
          },
          title: {
            type: "string",
            description: "Deskripsi singkat. Contoh: 'Bayar SPaylater', 'Cicilan Kartu Kredit'."
          },
          date: {
            type: "string",
            description: "Tanggal YYYY-MM-DD. Default ke hari ini kalo gak disebut."
          }
        },
        required: ["sourceWalletName", "targetWalletName", "amount", "title"]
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
    case "suggestTransfer":
      return { needsConfirmation: true, transaction: args };
    default:
      return { error: `Unknown function: ${functionName}` };
  }
}

export function detectLanguage(message: string): "INDONESIA" | "ENGLISH" {
  const lower = message.toLowerCase();

  const idIndicators = [
    "gw ", " gw", "gue", "aku", "lo ", " lo", "nggak", "gak ", " ngga", "aja ", "dong", "gitu",
    "abis", "udah", " dah", "beli", "bayar", "catat", "saldo", "berapa", "bulan ini", "minggu ini",
    "struk", "gaji", "gajian", "dapet", "mau ", "kok ", "sih ", "deh ", "bos", "banget", "ngasih",
    "uang", "duit", "mahal", "murah", "bisa ", "coba", "emang", "kalo", "kalau", "abis"
  ];
  const enIndicators = [
    "how much", "i want", "i have", "i spent", "i spend", "spent ", " spend ", "this month",
    "this week", "last month", "last week", "buy", "bought", "purchase", "balance", "summary",
    "please", " the ", "today", "yesterday", "total", "wallets", "money", "expenses", "income",
    "salary", "save it", "got paid", "payday", "my ", " can i"
  ];

  const idScore = idIndicators.filter(k => lower.includes(k)).length;
  const enScore = enIndicators.filter(k => lower.includes(k)).length;

  if (enScore >= 2 || enScore > idScore) return "ENGLISH";
  return "INDONESIA";
}

export function classifyIntent(message: string): { function: string; hint: string } {
  const lower = message.toLowerCase();

  const isIncome = /\b(gajian|gaji\b|dapet gaji|terima gaji|barusan gajian|bonus\b|pemasukan|income|got paid|received|salary|payday|paid me|allowance)\b/.test(lower);
  const isExpense = /\b(beli|record|catat|abis\b|bayar|pesan|bought|purchase|paid for|expense)\b/.test(lower);
  const isBalance = /\b(saldo|balance|net worth|dompet|wallets|kekayaan)\b/.test(lower)
    || /\bhow much money\b.*\b(do i have|have|left|remaining|total)\b/.test(lower);
  const isTransfer = /\b(bayar|bayarin|lunasi|angsuran|bayar\s+tagihan|bayar\s+cicilan|bayar\s+utang|bayar\s+angsuran)\b.*\b(paylater|spaylater|gopaylater|kredivo|pinjol|pinjaman|utang|cicilan|kartu\s+kredit|\bcc\b|tagihan|bill|debt|installment|credit card|pay\s+off|settle)\b|\b(pay\s+(my\s+)?(paylater|credit card|\bcc\b|bill|debt|installment)|pay\s+off|settle)\b/i.test(lower);
  const isQuery = /\b(berapa|total|ringkasan|laporan|summary|spending|report|monthly|weekly|daily|this month|this week|this year|bulan ini|minggu ini|tahun ini|how much|spend|spent|pengeluaran|pemasukan|expenses)\b/.test(lower);

  if (isTransfer) {
    return { function: "suggestTransfer", hint: "INI ADALAH PEMBAYARAN TAGIHAN/UTANG (transfer antar dompet). Jangan catat sebagai expense. Panggil suggestTransfer dengan sourceWalletName (dompet PEMBAYAR, uang keluar) dan targetWalletName (dompet UTANG paylater/kartu kredit yang dibayar). Kalau user belum sebut dompet pembayar, TANYA dulu mau bayar dari mana." };
  }
  if (isIncome && !isQuery) {
    return { function: "suggestTransaction", hint: "INI ADALAH TRANSAKSI PEMASUKAN (income). Jangan panggil queryFinances atau getWalletSummary. Langsung panggil suggestTransaction dengan type:income." };
  }
  if (isExpense && !isQuery) {
    return { function: "suggestTransaction", hint: "INI ADALAH TRANSAKSI PENGELUARAN (expense). Jangan panggil queryFinances atau getWalletSummary. Langsung panggil suggestTransaction dengan type:expense." };
  }
  if (isBalance) {
    return { function: "getWalletSummary", hint: "INI ADALAH CEK SALDO. Jangan catat transaksi. Langsung panggil getWalletSummary()." };
  }
  if (isQuery) {
    return { function: "queryFinances", hint: "INI ADALAH PERTANYAAN LAPORAN. Jangan catat transaksi. Langsung panggil queryFinances()." };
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

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthTxs = await prisma.transaction.findMany({
    where: { userId, date: { gte: monthStart } },
    orderBy: { date: "desc" }
  });

  const monthIncome = monthTxs.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const monthExpense = monthTxs.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const byCategory: Record<string, number> = {};
  monthTxs.filter(t => t.type === "expense").forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });
  const topCat = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];

  return {
    wallets: wallets.map(w => ({ id: w.id, name: w.name, type: w.type, balance: w.balance })),
    totalAssets: assets,
    totalDebts: debts,
    netWorth: assets - debts,
    month: {
      income: monthIncome,
      expense: monthExpense,
      netFlow: monthIncome - monthExpense,
      transactionCount: monthTxs.length,
      topCategory: topCat?.[0] || null,
      topCategoryAmount: topCat?.[1] || 0
    }
  };
}
