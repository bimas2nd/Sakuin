import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import OpenAI from "openai";
import { systemPrompts, tools, executeFunction, classifyIntent, detectLanguage, extractWalletName, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/ai";
import { inferCategory, sanitizeCategory } from "@/lib/categories";
import { ai, AI_CHAT_MODEL, AI_VISION_MODEL, AI_PROVIDER_LABEL, AI_IS_LOCAL } from "@/lib/llm";
import prisma from "@/lib/prisma";
import { getLocalDateKey, safeTransactionDate, isAllowedImageUrl } from "@/lib/utils";
import { rateLimit, cleanupExpiredBuckets } from "@/lib/rate-limit";
import fs from "fs";

const debugLog = (msg: string) => {
  if (process.env.AI_DEBUG_LOG) {
    try { fs.appendFileSync(process.env.AI_DEBUG_LOG, `${Date.now()} ${msg}\n`); } catch {}
  } else {
    console.log(`[savage-ai] ${msg}`);
  }
};

const WALLET_VALIDATION_PROMPT = `\n\nRESPONSE FORMATTING RULES:
- Always format money as Rp X.XXX (use period for thousands, e.g. Rp 1.500.000)
- NEVER use markdown asterisks (* or **) or underscores (_) — all text renders as-is, use plain newlines for line breaks
- Max 1 emoji per reply, only when relevant. No emoji spam like 💳✨🔥
- Keep responses concise (2-4 sentences max for summaries)
- NEVER output raw JSON or code blocks with financial data
- When showing category breakdown, mention the top 3 categories`;

const RECEIPT_SYSTEM_INSTRUCTION = `\n\nRECEIPT PROTOCOL (IKUTI LANGKAH INI):
1. Ketika user upload struk, pertama JELASKAN isi struk dengan singkat (item-item + total)
2. Lalu TANYAKAN: barang/item mana yang mau dicatat? Beri user opsi untuk milih
3. Setelah user nyebut barang, TANYAKAN: mau pake dompet apa?
4. JANGAN panggil suggestTransaction SEBELUM user specify dompet
5. Kalau user belum specify barang dari struk, TANYAKAN dulu barangnya apa aja`;


const ollama = ai;

const ollamaLocal = new OpenAI({
  baseURL: process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
  apiKey: "ollama",
});
const LOCAL_CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "qwen3:4b-instruct";

const CHAT_MODEL = AI_CHAT_MODEL;
const VISION_MODEL = AI_VISION_MODEL;

async function getContext(userId: string, name: string) {
  const wallets = await prisma.wallet.findMany({ where: { userId } });
  const customCats = await prisma.category.findMany({ where: { userId } });

  const recentTransactions = await prisma.transaction.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 7,
    select: { title: true, amount: true, type: true, category: true, date: true }
  });

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthTxs = await prisma.transaction.findMany({
    where: { userId, date: { gte: monthStart } },
    select: { title: true, amount: true, type: true, category: true }
  });

  const monthExpense = monthTxs.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const monthIncome = monthTxs.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);

  const byCategory: Record<string, number> = {};
  monthTxs.filter(t => t.type === "expense").forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });
  const topCategories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([category, amount]) => ({ category, amount }));

  const expenseTxs = monthTxs.filter(t => t.type === "expense").sort((a, b) => b.amount - a.amount);
  const largestExpenseThisMonth = expenseTxs[0] ? { title: expenseTxs[0].title, amount: expenseTxs[0].amount } : null;

  return {
    name: name?.split(" ")[0] || "Buddy",
    wallets: wallets.map(w => ({ id: w.id, name: w.name, type: w.type, balance: w.balance })),
    expenseCategories: [...EXPENSE_CATEGORIES, ...customCats.filter(c => c.type === "expense").map(c => c.name)],
    incomeCategories: [...INCOME_CATEGORIES, ...customCats.filter(c => c.type === "income").map(c => c.name)],
    recentTransactions: recentTransactions.map(t => ({
      title: t.title, amount: t.amount, type: t.type, category: t.category, date: t.date
    })),
    thisMonth: {
      expense: monthExpense,
      income: monthIncome,
      netFlow: monthIncome - monthExpense,
      transactionCount: monthTxs.length,
      topCategories
    },
    largestExpenseThisMonth
  };
}

function extractBalancedJson(text: string, startIdx: number): string | null {
  let depth = 0;
  let inString = false;
  let start = -1;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && start >= 0) return text.substring(start, i + 1);
    }
  }
  return null;
}

function fixAndParseJson(raw: string): any {
  let fixed = raw
    .replace(/([{,]\s*)-([a-zA-Z_][a-zA-Z0-9_]*)"\s*:/g, '$1"$2":')
    .replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)"\s*:/g, '$1"$2":')
    .replace(/([{,]\s*)(['"]?)([a-zA-Z0-9_]+)\2\s*[:=]\s*/g, '$1"$3":')
    .replace(/:\s*'([^']*?)'/g, ':"$1"')
    .replace(/:\s*([a-zA-Z][a-zA-Z0-9_]*)\s*([,}])/g, ':"$1"$2')
    .replace(/,\s*}/g, '}')
    .replace(/,\s*]/g, ']');
  try { return JSON.parse(fixed); } catch { }
  fixed = fixed.replace(/"parameters"\s*:\s*\[/g, '"parameters":{').replace(/\}\]?\s*$/g, '}');
  try { return JSON.parse(fixed); } catch { }
  return null;
}

function extractToolCall(text: string): { name: string; args: any } | null {
  const knownFunctions = ['suggestTransaction', 'suggestTransfer', 'queryFinances', 'getWalletSummary'];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '{') continue;
    const jsonBlock = extractBalancedJson(text, i);
    if (!jsonBlock) continue;
    let parsed = fixAndParseJson(jsonBlock);
    if (!parsed) continue;
    if (parsed && knownFunctions.includes(parsed.name)) {
      const args = parsed.arguments || parsed.parameters || parsed;
      if (args && typeof args === 'object' && !Array.isArray(args)) {
        return { name: parsed.name, args };
      }
    }
  }
  // Fallback: try code blocks
  const codeBlockMatch = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (codeBlockMatch) {
    const parsed = fixAndParseJson(codeBlockMatch[1]);
    if (parsed && knownFunctions.includes(parsed.name)) {
      const args = parsed.arguments || parsed.parameters || parsed;
      if (args && typeof args === 'object' && !Array.isArray(args)) {
        return { name: parsed.name, args };
      }
    }
  }
  return null;
}

function parseAmountValue(raw: any): number {
  if (raw == null) return 0;
  if (typeof raw === "number") return Math.round(raw);
  let s = String(raw).trim().toLowerCase().replace(/\brp\s*/g, "").replace(/\s+/g, " ").trim();
  if (!s) return 0;
  const m = s.match(/^([\d.,]+)\s*(ribu|rb|jt|juta|million|mln|mio|miliar|milyar|billion|k|m)?$/);
  if (m && m[2]) {
    let value = parseFloat(m[1].replace(/,/g, "."));
    if (isNaN(value)) return 0;
    const suf = m[2];
    if (suf === "k" || suf === "rb" || suf === "ribu") value *= 1e3;
    else if (suf === "miliar" || suf === "milyar" || suf === "billion") value *= 1e9;
    else value *= 1e6;
    return Math.round(value);
  }
  const digits = s.replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

function isValidToolArgs(args: any): boolean {
  if (!args) return false;
  const numAmount = parseAmountValue(args.amount);
  if (!numAmount || numAmount <= 0) return false;
  if (!args.walletName) return false;
  return true;
}

function invalidSuggestionReply(args: any, hasContent: string): string {
  const numAmount = parseAmountValue(args.amount);
  const missing: string[] = [];
  if (!numAmount || numAmount <= 0) missing.push("berapa nominalnya");
  if (!args.walletName) missing.push("pake dompet mana");
  const hint = missing.length ? `Gw butuh info dulu: ${missing.join(" sama ")}?` : "Ada yang kurang. Mau catat apa?";
  return hasContent ? `${hasContent}\n\n${hint}` : hint;
}

function normalizeToolArgs(args: any, ctx?: any): any {
  const type: "income" | "expense" = args.type === "income" ? "income" : "expense";
  const amount = parseAmountValue(args.amount);
  const validCats = type === "income" ? ctx?.incomeCategories : ctx?.expenseCategories;
  let category = sanitizeCategory(type, args.category, validCats);
  if (!category) category = inferCategory(type, args.title || args.category || "");
  return {
    type,
    amount: amount || 0,
    title: args.title || args.category || "Transaction",
    category,
    walletName: args.walletName || "",
    date: safeTransactionDate(args.date)
  };
}

const RECORD_EXPENSE_WORDS = /\b(beli|record|catat|abis|bayar|pesan|makan|belanja|jajan|bought|purchase|paid|expense|spent|minum|sarapan)\b/i;
const RECORD_INCOME_WORDS = /\b(gaji|gajian|dapet|terima|bonus|pemasukan|income|salary|payday|allowance|received|got\s+paid|gajian)\b/i;

function parseInlineAmountValue(raw: string): number {
  if (!raw) return 0;
  const s = String(raw).trim().toLowerCase().replace(/\brp\b/g, "").replace(/\s+/g, "").trim();
  if (!s) return 0;
  const m = s.match(/^([\d.,]+?)([a-z]*)$/);
  if (!m) return 0;
  const numPart = m[1];
  const suffix = m[2];
  let normalized = numPart;
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(numPart)) {
    normalized = numPart.replace(/[.,]/g, "");
  } else {
    normalized = numPart.replace(/,/g, ".");
  }
  let value = parseFloat(normalized);
  if (isNaN(value)) return 0;
  if (suffix === "k" || suffix === "rb" || suffix === "ribu") value *= 1e3;
  else if (suffix === "miliar" || suffix === "milyar") value *= 1e9;
  else if (suffix === "jt" || suffix === "juta" || suffix === "jta" || suffix === "mln" || suffix === "mio" || suffix === "million") value *= 1e6;
  return Math.round(value);
}

function findAmountInText(text: string): { value: number; index: number } | null {
  const lower = text.toLowerCase();
  const m = lower.match(/\d[\d.,]*\s*(?:ribu|rb|jt|juta|jta|miliar|milyar|mln|mio|million|k)?/);
  if (!m || m.index === undefined) return null;
  const value = parseInlineAmountValue(m[0]);
  if (!value) return null;
  return { value, index: m.index };
}

function extractWalletFromText(text: string): string | null {
  const t = text.replace(/\b(yaa+|yah|dong|aja|nih|sih|dah|deh|saja|bgt|banget)\b\s*$/gi, "").trim();
  const m = t.toLowerCase().match(/(?:^|\s)(?:pake|pakai|dari|via|ke)\s+([a-z0-9]+(?:\s+[a-z0-9]+)*?)\s*$/);
  return m ? m[1].trim() : null;
}

function cleanTitlePart(part: string): string {
  return part
    .replace(/\b(mau|gw|gue|aku|saya|tolong|udah|udh|abis|barusan|hari\s+ini|nih|dong|yaa+|yah|aja|sih|deh|pingin|pengen|haloo+|halo|hallo|iya|kak|bro|bray|gaskeun|seharga)\b/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,:;!?-]+|[\s.,:;!?-]+$/g, "")
    .trim();
}

function parseTransactionFromMessage(message: string, ctx: any): any | null {
  const text = message.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  const isExpense = RECORD_EXPENSE_WORDS.test(lower);
  const isIncome = RECORD_INCOME_WORDS.test(lower);
  if (!isExpense && !isIncome) return null;

  const amountHit = findAmountInText(text);
  if (!amountHit) return null;

  const type: "income" | "expense" = isIncome ? "income" : "expense";
  const walletName = extractWalletFromText(text);
  const matchedWallet = walletName ? findMatchingWallet(ctx.wallets, walletName) : null;
  if (!matchedWallet) return null;

  let titlePart = text.slice(0, amountHit.index);
  if (walletName) {
    titlePart = titlePart.replace(
      new RegExp(`(?:pake|pakai|dari|via|ke)\\s+${walletName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"),
      " "
    );
  }
  let title = cleanTitlePart(titlePart);
  if (!title) title = type === "income" ? "Pemasukan" : "Pengeluaran";
  else title = title.charAt(0).toUpperCase() + title.slice(1);

  return {
    type,
    amount: amountHit.value,
    title,
    category: inferCategory(type, title),
    walletName: matchedWallet.name,
    walletId: matchedWallet.id,
    date: safeTransactionDate()
  };
}

function suggestReply(tx: any): string {
  return `${tx.type === "expense" ? "🔻 Expense" : "🟢 Income"}: ${tx.title}\n💰 Rp ${(tx.amount || 0).toLocaleString("id-ID")}\n💳 ${tx.walletName || "—"}\n🏷️ ${tx.category || "—"}\n📅 ${tx.date || getLocalDateKey()}\n\nKonfirmasi?`;
}

function replyMentionsTransaction(reply: string, tx: any): boolean {
  if (!reply) return false;
  const r = reply.toLowerCase();
  const amountFormatted = (tx.amount || 0).toLocaleString("id-ID");
  if (r.includes(amountFormatted) || r.includes(String(tx.amount))) return true;
  const titleWords = String(tx.title || "").toLowerCase().split(/\s+/).filter((w: string) => w.length >= 3);
  return titleWords.some((w: string) => r.includes(w));
}

function fallbackTransaction(reply: string, userMessage: string, ctx: any): any | null {
  const base = parseTransactionFromMessage(userMessage, ctx);
  if (!base) return null;
  const replyAmount = findAmountInText(reply);
  if (replyAmount && replyAmount.value > 0 && replyAmount.value !== base.amount) {
    base.amount = replyAmount.value;
  }
  if (!replyMentionsTransaction(reply, base)) return null;
  return base;
}

function findMatchingWallet(wallets: any[], walletName: string): any | null {
  if (!walletName) return null;
  return wallets.find((w: any) => w.name.toLowerCase() === walletName.toLowerCase()) || null;
}

async function handleSuggestTransaction(
  rawArgs: any, ctx: any, receiptUrl: string | null
): Promise<{ reply: string; action: string | null; transaction?: any }> {
  const args = normalizeToolArgs(rawArgs, ctx);
  const matchedWallet = findMatchingWallet(ctx.wallets, args.walletName);
  if (!matchedWallet) {
    const walletList = ctx.wallets.map((w: any) => w.name).join(", ");
    const msg = ctx.wallets.length === 0
      ? "Lo belum punya dompet nih. Buat dulu di sidebar ya."
      : `Dompet "${args.walletName}" nggak ditemukan. Dompet lo: ${walletList}. Mau pake yang mana?`;
    return { reply: msg, action: null };
  }
  return {
    reply: suggestReply({ ...args, walletName: matchedWallet.name }),
    action: "confirm_transaction" as const,
    transaction: {
      type: args.type, amount: args.amount, title: args.title,
      category: args.category, walletName: args.walletName,
      walletId: matchedWallet.id,
      date: args.date || getLocalDateKey(),
      receiptUrl: receiptUrl || null
    }
  };
}

function isValidTransferArgs(args: any): boolean {
  if (!args) return false;
  const numAmount = parseAmountValue(args.amount);
  if (!numAmount || numAmount <= 0) return false;
  if (!args.sourceWalletName || !args.targetWalletName) return false;
  return true;
}

function invalidTransferReply(args: any, hasContent: string): string {
  const numAmount = parseAmountValue(args.amount);
  const missing: string[] = [];
  if (!numAmount || numAmount <= 0) missing.push("berapa nominalnya");
  if (!args.sourceWalletName) missing.push("dompet pembayarnya (dari mana)");
  if (!args.targetWalletName) missing.push("dompet utangnya (paylater/cc mana)");
  const hint = missing.length ? `Gw butuh info dulu: ${missing.join(" sama ")}?` : "Ada yang kurang. Bayar tagihan yang mana?";
  return hasContent ? `${hasContent}\n\n${hint}` : hint;
}

function suggestTransferReply(tx: any): string {
  return `🔁 Transfer: ${tx.title}\n💰 Rp ${(tx.amount || 0).toLocaleString("id-ID")}\n⬅️ ${tx.walletName} → ${tx.targetWalletName}\n📅 ${tx.date || getLocalDateKey()}\n\nKonfirmasi?`;
}

async function handleSuggestTransfer(
  rawArgs: any, ctx: any, receiptUrl: string | null
): Promise<{ reply: string; action: string | null; transaction?: any }> {
  const amount = parseAmountValue(rawArgs.amount);
  const source = findMatchingWallet(ctx.wallets, rawArgs.sourceWalletName);
  const target = findMatchingWallet(ctx.wallets, rawArgs.targetWalletName);
  const walletList = ctx.wallets.map((w: any) => w.name).join(", ");

  if (!source && !target) {
    const msg = ctx.wallets.length === 0
      ? "Lo belum punya dompet nih. Buat dulu di sidebar ya."
      : `Dompet "${rawArgs.sourceWalletName}" & "${rawArgs.targetWalletName}" gak ditemukan. Dompet lo: ${walletList}.`;
    return { reply: msg, action: null };
  }
  if (!source) {
    return { reply: `Dompet pembayar "${rawArgs.sourceWalletName}" gak ditemukan. Dompet lo: ${walletList}. Mau bayar pake dompet mana?`, action: null };
  }
  if (!target) {
    return { reply: `Dompet utang "${rawArgs.targetWalletName}" gak ditemukan. Dompet lo: ${walletList}. Paylater/cc lo yang mana?`, action: null };
  }
  if (source.id === target.id) {
    return { reply: "Dompet pembayar sama dompet utangnya itu sama. Bayar utang pake dompet yang lain dong.", action: null };
  }

  const title = rawArgs.title || `Bayar ${target.name}`;
  return {
    reply: suggestTransferReply({ ...rawArgs, title, amount, walletName: source.name, targetWalletName: target.name }),
    action: "confirm_transaction" as const,
    transaction: {
      type: "transfer",
      amount,
      title,
      category: "Transfer",
      walletName: source.name,
      walletId: source.id,
      targetWalletName: target.name,
      targetWalletId: target.id,
      date: safeTransactionDate(rawArgs.date),
      receiptUrl: receiptUrl || null
    }
  };
}

async function followUpAfterFunction(
  model: string, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  funcName: string, funcArgs: any, funcResult: any
): Promise<{ reply: string; action: null }> {
  const toolCallId = "tool_" + Date.now();
  messages.push({
    role: "assistant", content: null,
    tool_calls: [{
      id: toolCallId, type: "function" as const,
      function: { name: funcName, arguments: JSON.stringify(funcArgs) }
    }]
  });
  messages.push({ role: "tool", tool_call_id: toolCallId, content: JSON.stringify(funcResult) });
  let followUp;
  try {
    followUp = await safeChatCompletion(model, messages, 2048);
  } catch (e: any) {
    const code = e?.error?.code || e?.code || "";
    const msg = e?.message || "";
    if (code === "rate_limit_exceeded" || msg.includes("ECONNREFUSED") || msg.includes("ENOTFOUND")) {
      followUp = await ollamaLocal.chat.completions.create({ model: LOCAL_CHAT_MODEL, messages, max_tokens: 2048 });
    } else {
      throw e;
    }
  }
  return { reply: followUp.choices[0].message.content || "...", action: null };
}

async function safeChatCompletion(
  model: string,
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  maxTokens: number,
  tools?: OpenAI.Chat.Completions.ChatCompletionTool[]
): Promise<OpenAI.Chat.Completions.ChatCompletion> {
  const params: any = { model, messages, max_tokens: maxTokens };
  if (tools && tools.length > 0) params.tools = tools;
  try {
    return await ollama.chat.completions.create(params);
  } catch (err: any) {
    const status = err?.error?.code || err?.code || 0;
    if (status === 429) {
      const e: any = new Error("Rate limit exceeded");
      e.status = 429;
      throw e;
    }
    if (status === 400) {
      const e: any = new Error("Bad request");
      e.status = 400;
      throw e;
    }
    throw err;
  }
}

async function callOllama(
  userId: string, userMessage: string, history: any[],
  receiptUrl: string | null, ctx: any, systemPrompt: string
) {
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt }
  ];

  for (const msg of history) {
    if (msg.role === "user") messages.push({ role: "user", content: msg.content });
    else if (msg.role === "assistant") messages.push({ role: "assistant", content: msg.content });
  }

  const model = receiptUrl ? VISION_MODEL : CHAT_MODEL;

  const userContent: any[] = [{ type: "text", text: userMessage }];
  if (receiptUrl) {
    try {
      const imgRes = await fetch(receiptUrl);
      const imgBuffer = Buffer.from(await imgRes.arrayBuffer());
      const mimeType = imgRes.headers.get("content-type") || "image/jpeg";
      const base64 = imgBuffer.toString("base64");
      userContent.push({ type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } });
    } catch {
      userContent.push({ type: "text", text: `[Gagal load gambar: ${receiptUrl}]` });
    }
  }
  messages.push({ role: "user", content: userContent });

  let response;
  const tModel0 = Date.now();
    try {
      debugLog(`PRE model=${model} messages=${messages.length} sysLen=${systemPrompt.length} tools=${tools.length}`);
      response = await safeChatCompletion(model, messages, 2048, tools);
    debugLog(`model call w/ tools: ${Date.now() - tModel0}ms`);
  } catch (primaryErr: any) {
    const primaryCode = primaryErr?.error?.code || primaryErr?.code || "";
    const primaryMsg = primaryErr?.message || "";
    if (primaryCode === "rate_limit_exceeded" || primaryMsg.includes("ECONNREFUSED") || primaryMsg.includes("ENOTFOUND")) {
      try {
        response = await ollamaLocal.chat.completions.create({
          model: LOCAL_CHAT_MODEL, messages, max_tokens: 2048,
        });
        debugLog(`fallback to local Ollama: ${Date.now() - tModel0}ms`);
      } catch {
        response = await safeChatCompletion(model, messages, 2048);
        debugLog(`model call w/o tools (fallback): ${Date.now() - tModel0}ms`);
      }
    } else {
      response = await safeChatCompletion(model, messages, 2048);
      debugLog(`model call w/o tools (fallback): ${Date.now() - tModel0}ms`);
    }
  }

  const choice = response.choices[0];
  let toolCalls = choice.message.tool_calls;

  if (!toolCalls || toolCalls.length === 0) {
    const text = choice.message.content || "";
    const parsed = extractToolCall(text);
    if (parsed && parsed.name === "suggestTransaction" && isValidToolArgs(parsed.args)) {
      return await handleSuggestTransaction(parsed.args, ctx, receiptUrl);
    }
    if (parsed && parsed.name === "suggestTransfer" && isValidTransferArgs(parsed.args)) {
      return await handleSuggestTransfer(parsed.args, ctx, receiptUrl);
    }
    if (parsed && parsed.name !== "suggestTransaction" && parsed.name !== "suggestTransfer") {
      const result = await executeFunction(userId, parsed.name, parsed.args);
      return await followUpAfterFunction(model, messages, parsed.name, parsed.args, result);
    }
    const fallbackTx = fallbackTransaction(text, userMessage, ctx);
    if (fallbackTx) {
      return {
        reply: suggestReply(fallbackTx),
        action: "confirm_transaction" as const,
        transaction: {
          type: fallbackTx.type, amount: fallbackTx.amount, title: fallbackTx.title,
          category: fallbackTx.category, walletName: fallbackTx.walletName,
          walletId: fallbackTx.walletId,
          date: fallbackTx.date,
          receiptUrl: receiptUrl || null
        }
      };
    }
    return { reply: text, action: null as null };
  }

  const ftc = toolCalls.find(tc => tc.type === 'function') as OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall | undefined;
  if (!ftc) return { reply: choice.message.content || "...", action: null as null };

  if (ftc.function.name === "suggestTransaction" || ftc.function.name === "suggestTransfer") {
    let args: any;
    try { args = JSON.parse(ftc.function.arguments); } catch { args = null; }
    if (ftc.function.name === "suggestTransfer") {
      if (!args || !isValidTransferArgs(args)) {
        return { reply: invalidTransferReply(args, choice.message.content || ""), action: null as null };
      }
      return await handleSuggestTransfer(args, ctx, receiptUrl);
    }
    if (!args || !isValidToolArgs(args)) {
      return { reply: invalidSuggestionReply(args, choice.message.content || ""), action: null as null };
    }
    return await handleSuggestTransaction(args, ctx, receiptUrl);
  }

  const funcCalls = toolCalls.filter(tc => tc.type === 'function') as OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall[];
  const results = await Promise.all(
    funcCalls.map(async tc => {
      let parsedArgs: any = {};
      try { parsedArgs = JSON.parse(tc.function.arguments); } catch {}
      return executeFunction(userId, tc.function.name, parsedArgs);
    })
  );

  messages.push({
    role: "assistant", content: null,
    tool_calls: funcCalls.map(tc => ({
      id: tc.id, type: "function" as const,
      function: { name: tc.function.name, arguments: tc.function.arguments }
    }))
  });
  for (let i = 0; i < funcCalls.length; i++) {
    messages.push({ role: "tool", tool_call_id: funcCalls[i].id, content: JSON.stringify(results[i]) });
  }

  const followUp = await safeChatCompletion(model, messages, 2048);
  return { reply: followUp.choices[0].message.content || "...", action: null as null };
}

export async function POST(req: Request) {
  try {
    const tReq0 = Date.now();
    debugLog("START");
    const session = await getServerSession(authOptions);
    debugLog(`getServerSession: ${Date.now() - tReq0}ms`);
    if (!session?.user?.id) {
      return NextResponse.json({ reply: "Please login first." }, { status: 401 });
    }

    // FIX SECURITY: batasi pemakaian AI per user biar token tidak dibakar
    cleanupExpiredBuckets();
    const aiLimit = await rateLimit(`ai:chat:${session.user.id}`, 30, 60 * 1000);
    if (!aiLimit.ok) {
      return NextResponse.json(
        { reply: `Kebanyakan request. Tunggu ${aiLimit.retryAfter} detik lagi.` },
        { status: 429, headers: { "Retry-After": String(aiLimit.retryAfter) } }
      );
    }

    const body = await req.json();
    const { message, history = [], personality = "brutal" } = body;
    const forcedLang: "ENGLISH" | "INDONESIA" | null = body.lang === "ENGLISH" || body.lang === "INDONESIA" ? body.lang : null;
    const { receiptUrl, receiptContext } = body;
    // FIX SECURITY (SSRF): jangan pernah fetch URL sembarangan — hanya dari Supabase Storage
    const safeReceiptUrl = isAllowedImageUrl(receiptUrl) ? receiptUrl : null;
    const userMessage = typeof message === 'string' ? message : JSON.stringify(message);

    if (!userMessage?.trim()) {
      return NextResponse.json({ reply: "Say something!" }, { status: 400 });
    }

    const ctx = await getContext(session.user.id, session.user?.name || "Buddy");
    debugLog(`getContext: ${Date.now() - tReq0}ms`);
    const pKey = ((personality === "normal" || personality === "professional") ? personality : "brutal") as keyof typeof systemPrompts;
    const langKey = detectLanguage(userMessage);
    let systemPrompt = systemPrompts[pKey](ctx, langKey, forcedLang || undefined);

    const intent = classifyIntent(userMessage);
    if (intent.function !== "unknown") {
      const detectedWallet = extractWalletName(userMessage, ctx.wallets);
      const walletHint = detectedWallet ? ` (terdeteksi dompet: "${detectedWallet}")` : " (dompet belum disebut, tanya user)";
      systemPrompt += `\n\n⚠️ PETUNJUK SISTEM: Pesan user ini diklasifikasikan sebagai INTENSI: ${intent.function}${walletHint}. ${intent.hint}`;
    }

    systemPrompt += WALLET_VALIDATION_PROMPT;

    if (receiptContext && receiptContext.items?.length > 0) {
      const itemList = receiptContext.items.map((i: any) => `- ${i.name}: Rp ${(i.price || 0).toLocaleString("id-ID")}`).join("\n");
      systemPrompt += `\n\nRESI YANG DI-SCAN:\n${receiptContext.store ? `Toko: ${receiptContext.store}\n` : ""}${itemList}\n${receiptContext.total ? `\nTOTAL: Rp ${receiptContext.total.toLocaleString("id-ID")}` : ""}`;
      systemPrompt += RECEIPT_SYSTEM_INSTRUCTION;
    }

    const result = await callOllama(session.user.id, userMessage, history, safeReceiptUrl, ctx, systemPrompt);
    return NextResponse.json(result);

  } catch (error: any) {
    console.error("Ollama Error:", error);
    const status = error?.status || error?.error?.code || error?.code || 0;
    const msg = error?.message || "";

    if (status === 429) {
      return NextResponse.json({
        error: "Rate limit exceeded. The AI provider is currently busy. Please wait a moment and try again.",
      }, { status: 429 });
    }

    if (status === 400) {
      return NextResponse.json({
        error: "Bad request. The AI model could not process the prompt or image format.",
      }, { status: 400 });
    }

    if (msg.includes("401") || msg.includes("invalid api key") || msg.includes("Incorrect API key")) {
      return NextResponse.json({
        reply: "⚠️ API key AI salah atau kadaluarsa. Cek variabel `AI_API_KEY` di .env.\nDaftar gratis di https://console.groq.com",
        action: null
      }, { status: 401 });
    }

    if (msg.includes("ECONNREFUSED") || msg.includes("connect") || msg.includes("econn") || msg.includes("ENOTFOUND")) {
      return NextResponse.json({
        reply: AI_IS_LOCAL
          ? "⚠️ Ollama gak jalan. Buka terminal, jalankan: **ollama serve**\nDownload: https://ollama.com"
          : `⚠️ Gagal terhubung ke provider AI (${AI_PROVIDER_LABEL}). Cek koneksi internet & konfigurasi AI_BASE_URL.`,
        action: null
      }, { status: 503 });
    }

    if (msg.includes("model") && (msg.includes("not found") || msg.includes("404"))) {
      const failedModel = msg.includes(VISION_MODEL) ? VISION_MODEL : CHAT_MODEL;
      return NextResponse.json({
        reply: AI_IS_LOCAL
          ? `⚠️ Model "${failedModel}" belum di-pull. Jalankan:\n**ollama pull ${failedModel}**`
          : `⚠️ Model "${failedModel}" tidak tersedia di provider (${AI_PROVIDER_LABEL}). Cek variabel AI_CHAT_MODEL / AI_VISION_MODEL.`,
        action: null
      }, { status: 404 });
    }

    if (msg.includes("429")) {
      return NextResponse.json({
        reply: "⚠️ Rate limit provider AI kena. Tunggu sebentar lalu coba lagi.",
        action: null
      }, { status: 429 });
    }

    return NextResponse.json({
      error: "An unexpected error occurred while processing your request.",
    }, { status: 500 });
  }
}
