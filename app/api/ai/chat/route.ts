import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import OpenAI from "openai";
import { systemPrompts, tools, executeFunction, classifyIntent, extractWalletName, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/ai";
import prisma from "@/lib/prisma";

const WALLET_VALIDATION_PROMPT = `\n\nRESPONSE FORMATTING RULES:
- Always format money as Rp X.XXX (use period for thousands, e.g. Rp 1.500.000)
- Use emojis to make responses visually scannable
- Keep responses concise (2-4 sentences max for summaries)
- NEVER output raw JSON or code blocks with financial data
- When showing category breakdown, mention the top 3 categories`;

const RECEIPT_SYSTEM_INSTRUCTION = `\n\nRECEIPT PROTOCOL (IKUTI LANGKAH INI):
1. Ketika user upload struk, pertama JELASKAN isi struk dengan singkat (item-item + total)
2. Lalu TANYAKAN: barang/item mana yang mau dicatat? Beri user opsi untuk milih
3. Setelah user nyebut barang, TANYAKAN: mau pake dompet apa?
4. JANGAN panggil suggestTransaction SEBELUM user specify dompet
5. Kalau user belum specify barang dari struk, TANYAKAN dulu barangnya apa aja`;


const ollama = new OpenAI({
  baseURL: process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
  apiKey: "ollama",
});

const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "llama3.1:8b";
const VISION_MODEL = process.env.OLLAMA_VISION_MODEL || "llama3.2-vision:11b";

async function getContext(userId: string, name: string) {
  const wallets = await prisma.wallet.findMany({ where: { userId } });
  const customCats = await prisma.category.findMany({ where: { userId } });
  return {
    name: name?.split(" ")[0] || "Buddy",
    wallets: wallets.map(w => ({ id: w.id, name: w.name, type: w.type, balance: w.balance })),
    expenseCategories: [...EXPENSE_CATEGORIES, ...customCats.filter(c => c.type === "expense").map(c => c.name)],
    incomeCategories: [...INCOME_CATEGORIES, ...customCats.filter(c => c.type === "income").map(c => c.name)]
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
  const knownFunctions = ['suggestTransaction', 'queryFinances', 'getWalletSummary'];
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

function isValidToolArgs(args: any): boolean {
  if (!args) return false;
  const amount = args.amount;
  const numAmount = typeof amount === "number" ? amount : parseInt(String(amount || "0").replace(/\D/g, ""), 10);
  if (!numAmount || numAmount <= 0) return false;
  if (!args.walletName) return false;
  return true;
}

function normalizeToolArgs(args: any): any {
  const amount = typeof args.amount === "number" ? args.amount : parseInt(String(args.amount || "0").replace(/\D/g, ""), 10);
  return {
    type: args.type || "expense",
    amount: isNaN(amount) ? 0 : amount,
    title: args.title || args.category || "Transaction",
    category: args.category || "",
    walletName: args.walletName || "",
    date: args.date || new Date().toISOString().split("T")[0]
  };
}

function findMatchingWallet(wallets: any[], walletName: string): any | null {
  if (!walletName) return null;
  return wallets.find((w: any) => w.name.toLowerCase() === walletName.toLowerCase()) || null;
}

async function handleSuggestTransaction(
  rawArgs: any, ctx: any, receiptUrl: string | null
): Promise<{ reply: string; action: string | null; transaction?: any }> {
  const args = normalizeToolArgs(rawArgs);
  const matchedWallet = findMatchingWallet(ctx.wallets, args.walletName);
  if (!matchedWallet) {
    const walletList = ctx.wallets.map((w: any) => w.name).join(", ");
    const msg = ctx.wallets.length === 0
      ? "Lo belum punya dompet nih. Buat dulu di sidebar ya."
      : `Dompet "${args.walletName}" nggak ditemukan. Dompet lo: ${walletList}. Mau pake yang mana?`;
    return { reply: msg, action: null };
  }
  return {
    reply: `${args.type === "expense" ? "🔻 Expense" : "🟢 Income"}: *${args.title}*\n💰 Rp ${(args.amount || 0).toLocaleString("id-ID")}\n💳 ${matchedWallet.name}\n🏷️ ${args.category || "—"}\n📅 ${args.date || new Date().toISOString().split("T")[0]}\n\nKonfirmasi?`,
    action: "confirm_transaction" as const,
    transaction: {
      type: args.type, amount: args.amount, title: args.title,
      category: args.category, walletName: args.walletName,
      walletId: matchedWallet.id,
      date: args.date || new Date().toISOString().split("T")[0],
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
  const followUp = await ollama.chat.completions.create({ model, messages, max_tokens: 2048 });
  return { reply: followUp.choices[0].message.content || "...", action: null };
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
  try {
    response = await ollama.chat.completions.create({
      model, messages, tools, tool_choice: "auto", max_tokens: 2048,
    });
  } catch {
    response = await ollama.chat.completions.create({
      model, messages, max_tokens: 2048,
    });
  }

  const choice = response.choices[0];
  let toolCalls = choice.message.tool_calls;

  if (!toolCalls || toolCalls.length === 0) {
    const text = choice.message.content || "";
    const parsed = extractToolCall(text);
    if (parsed && parsed.name === "suggestTransaction" && isValidToolArgs(parsed.args)) {
      return await handleSuggestTransaction(parsed.args, ctx, receiptUrl);
    }
    if (parsed && parsed.name !== "suggestTransaction") {
      const result = await executeFunction(userId, parsed.name, parsed.args);
      return await followUpAfterFunction(model, messages, parsed.name, parsed.args, result);
    }
    return { reply: text, action: null as null };
  }

  const ftc = toolCalls.find(tc => tc.type === 'function') as OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall | undefined;
  if (!ftc) return { reply: choice.message.content || "...", action: null as null };

  if (ftc.function.name === "suggestTransaction") {
    const args = JSON.parse(ftc.function.arguments);
    if (!isValidToolArgs(args)) {
      return { reply: choice.message.content || "...", action: null as null };
    }
    return await handleSuggestTransaction(args, ctx, receiptUrl);
  }

  const funcCalls = toolCalls.filter(tc => tc.type === 'function') as OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall[];
  const results = await Promise.all(
    funcCalls.map(tc => executeFunction(userId, tc.function.name, JSON.parse(tc.function.arguments)))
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

  const followUp = await ollama.chat.completions.create({ model, messages, max_tokens: 2048 });
  return { reply: followUp.choices[0].message.content || "...", action: null as null };
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ reply: "Please login first." }, { status: 401 });
    }

    const body = await req.json();
    const { message, history = [], personality = "brutal" } = body;
    const { receiptUrl, receiptContext } = body;
    const userMessage = typeof message === 'string' ? message : JSON.stringify(message);

    if (!userMessage?.trim()) {
      return NextResponse.json({ reply: "Say something!" }, { status: 400 });
    }

    const ctx = await getContext(session.user.id, session.user?.name || "Buddy");
    const pKey = ((personality === "normal" || personality === "professional") ? personality : "brutal") as keyof typeof systemPrompts;
    let systemPrompt = systemPrompts[pKey](ctx);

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

    const result = await callOllama(session.user.id, userMessage, history, receiptUrl, ctx, systemPrompt);
    return NextResponse.json(result);

  } catch (error: any) {
    console.error("Ollama Error:", error);
    const msg = error?.message || "";

    if (msg.includes("ECONNREFUSED") || msg.includes("connect") || msg.includes("econn")) {
      return NextResponse.json({
        reply: "⚠️ Ollama gak jalan. Buka terminal, jalankan: **ollama serve**\nDownload: https://ollama.com",
        action: null
      }, { status: 503 });
    }

    if (msg.includes("model") && (msg.includes("not found") || msg.includes("404"))) {
      const failedModel = msg.includes(VISION_MODEL) ? VISION_MODEL : CHAT_MODEL;
      return NextResponse.json({
        reply: `⚠️ Model "${failedModel}" belum di-pull. Jalankan:\n**ollama pull ${failedModel}**`,
        action: null
      }, { status: 404 });
    }

    return NextResponse.json({
      reply: `Error: ${msg.substring(0, 200)}`,
      action: null
    }, { status: 500 });
  }
}
