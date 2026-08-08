export const EXPENSE_CATEGORIES = [
  "F&B (Eats/Coffee)", "Entertainment (Games/Streaming)",
  "Sports (Futsal/Gym)", "Transportation (Gas/Train/Ride)",
  "Essentials (Rent/Groceries)", "Fashion (Clothes/Skincare)", "Other"
];

export const INCOME_CATEGORIES = [
  "Salary (Teaching/Work)", "Freelance Project (Web/IT)",
  "Allowance / Parents", "Bonus / Other"
];

type TxType = "income" | "expense";

const EXPENSE_RULES: { cat: string; keywords: string[] }[] = [
  { cat: "F&B (Eats/Coffee)", keywords: ["makan", "minum", "kopi", "coffee", "lunch", "dinner", "breakfast", "sarapan", "jajan", "goreng", "bakso", "mie", "restoran", "resto", "kafe", "cafe", "warkop", "go food", "gofood", "grabfood", "food", "nasi", "ayam", "burger", "mcd", "kfc", "eat"] },
  { cat: "Entertainment (Games/Streaming)", keywords: ["game", "games", "stream", "streaming", "netflix", "spotify", "steam", "youtube", "mobile legend", "mlbb", "pubg", "top up", "topup", "vip", "subscribe", "subscription", "disney", "vidio"] },
  { cat: "Sports (Futsal/Gym)", keywords: ["gym", "futsal", "sport", "badminton", "bulutangkis", "fitness", "renang", "tenis", "olahraga", "basket"] },
  { cat: "Transportation (Gas/Train/Ride)", keywords: ["bensin", "gas", "bbm", "taxi", "taksi", "grab", "gojek", "go ride", "ojek", "kereta", "train", "bus", "parkir", "parking", "tol", "toll", "bengkel", "angkot", "transport", "bahan bakar", "isi bensin"] },
  { cat: "Essentials (Rent/Groceries)", keywords: ["sewa", "rent", "indomaret", "alfamart", "alfamidi", "pasar", "groceries", "sembako", "belanja", "shopee", "tokopedia", "paket", "tagihan", "listrik", "pln", "air", "pdam", "internet", "wifi", "pulsa", "sembilan", "sembako", "beras", "sabun", "shampoo", "apotek", "obat", "kebutuhan", "kelontong"] },
  { cat: "Fashion (Clothes/Skincare)", keywords: ["baju", "clothes", "skincare", "sepatu", "hoodie", "fashion", "celana", "kaos", "jaket", "tas", "sandal", "pakaian"] },
];

const INCOME_RULES: { cat: string; keywords: string[] }[] = [
  { cat: "Salary (Teaching/Work)", keywords: ["gaji", "salary", "gajian", "teaching", "mengajar", "ngajar", "kerja", "honor", "thr", "uang kerja"] },
  { cat: "Freelance Project (Web/IT)", keywords: ["freelance", "project", "proyek", "website", "web", "it", "design", "desain", "coding", "program", "client"] },
  { cat: "Allowance / Parents", keywords: ["allowance", "uang jajan", "jajan", "orang tua", "parents", "ortu", "bulanan"] },
  { cat: "Bonus / Other", keywords: ["bonus", "hadiah", "kemenangan", "gift", "kado"] },
];

export function inferCategory(type: TxType, title?: string | null): string {
  const t = String(title || "").toLowerCase();
  if (!t) return type === "income" ? "Bonus / Other" : "Other";
  const rules = type === "income" ? INCOME_RULES : EXPENSE_RULES;
  for (const rule of rules) {
    if (rule.keywords.some((k) => t.includes(k))) return rule.cat;
  }
  return type === "income" ? "Bonus / Other" : "Other";
}

export function sanitizeCategory(
  type: TxType,
  category?: string | null,
  valid: string[] = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
): string {
  const raw = String(category || "").trim();
  if (!raw) return "";
  const exact = valid.find((c) => c.toLowerCase() === raw.toLowerCase());
  if (exact) return exact;
  const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  const fuzzy = valid.find((c) => {
    const cn = c.toLowerCase().replace(/[^a-z0-9]/g, "");
    return cn.length > 2 && (cn.includes(norm) || norm.includes(cn));
  });
  return fuzzy || "";
}
