'use client';

import React, { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame, Send, Loader2, ArrowRight, Camera, Command,
  Bot, User, X, RotateCcw, ChevronDown, Pen, Wallet, PieChart
} from "lucide-react";
import { cn, getLocalDateKey, safeTransactionDate } from "@/lib/utils";
import { inferCategory, sanitizeCategory } from "@/lib/categories";
import { notifyDataUpdated } from "@/components/quick-add-provider";
import { TransactionConfirmModal } from "@/components/modals/transaction-confirm-modal";
import { ReceiptUploadModal } from "@/components/modals/receipt-upload-modal";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface PendingTransaction {
  type: "income" | "expense" | "transfer";
  amount: number;
  title: string;
  category: string;
  walletName: string;
  walletId: string | null;
  targetWalletName?: string;
  targetWalletId?: string | null;
  date: string;
  receiptUrl?: string | null;
}

type Command = { cmd: string; desc: string; example: string; id?: string };

const COMMANDS: Command[] = [
  { cmd: "Record [item] [price]", id: "record", desc: "Log an expense or income", example: "Record lunch 35k" },
  { cmd: "Pay [bill] [amount]", id: "pay", desc: "Pay paylater / credit card / installment", example: "Pay SPaylater 500k from BCA" },
  { cmd: "Check balance", desc: "Check balance & net worth across all wallets", example: "How much money do I have?" },
  { cmd: "Monthly summary", desc: "This month's financial summary", example: "Give me a monthly summary" },
  { cmd: "Scan receipt", desc: "Upload a receipt photo and let AI read it", example: "Scan this receipt" },
  { cmd: "Roast me", desc: "Let AI roast your spending habits", example: "Roast my spending habits!" },
  { cmd: "Spending by category", desc: "See spending per category", example: "What did I spend on this month?" },
  { cmd: "Weekly report", desc: "Summary of the last 7 days", example: "How much did I spend this week?" },
  { cmd: "Commands", desc: "See everything AI can do", example: "/help" },
];

const MISSIONS = [
  {
    icon: Pen,
    label: "Record",
    desc: "Log income & expenses",
    message: "I want to record a transaction"
  },
  {
    icon: Wallet,
    label: "Balance",
    desc: "Check balance & net worth across all wallets",
    message: "What's my current balance across all wallets?"
  },
  {
    icon: PieChart,
    label: "Report",
    desc: "Detailed daily to monthly summary",
    message: "Give me a detailed monthly summary of my finances"
  },
  {
    icon: Camera,
    label: "Scan",
    desc: "Upload a receipt photo, AI reads it automatically",
    message: "I want to scan a receipt"
  },
  {
    icon: Flame,
    label: "Roast",
    desc: "Get brutally roasted for your spending habits",
    message: "Roast my spending habits!"
  },
];

const quickPrompts = [
  "Record my lunch for 35k",
  "What's my net worth?",
  "How much did I spend this month?",
  "Roast my spending habits!",
  "I just got paid 5 million",
  "Scan a receipt for me"
];

function parseAmountValue(raw: string): number {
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

function findAmount(text: string): { value: number; index: number } | null {
  const lower = text.toLowerCase();
  const m = lower.match(/\d[\d.,]*\s*(?:ribu|rb|jt|juta|jta|miliar|milyar|mln|mio|million|k)?/);
  if (!m || m.index === undefined) return null;
  const value = parseAmountValue(m[0]);
  if (!value) return null;
  return { value, index: m.index };
}

function extractWalletFromText(text: string): string | null {
  const t = text.replace(/\b(yaa+|yah|dong|aja|nih|sih|dah|deh|saja|bgt|banget)\b\s*$/gi, "").trim();
  const m = t.toLowerCase().match(/(?:^|\s)(?:pake|pakai|dari|via|ke)\s+([a-z0-9]+(?:\s+[a-z0-9]+)*?)\s*$/);
  return m ? m[1].trim() : null;
}

function extractBalancedJson(text: string, startIdx: number): string | null {
  let depth = 0;
  let inString = false;
  let start = -1;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") { i++; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start >= 0) return text.substring(start, i + 1);
    }
  }
  return null;
}

function normalizeTransaction(args: {
  type?: string;
  amount?: number | string;
  title?: string;
  description?: string;
  category?: string;
  walletName?: string;
  walletId?: string | null;
  targetWalletName?: string;
  targetWalletId?: string | null;
  date?: string;
  receiptUrl?: string | null;
}): PendingTransaction {
  const type: "income" | "expense" | "transfer" =
    args.type === "income" ? "income" : args.type === "transfer" ? "transfer" : "expense";
  const amount = typeof args.amount === "number" ? Math.round(args.amount) : parseAmountValue(String(args.amount || ""));
  const title = args.title || args.description || args.category || (type === "transfer" ? "Transfer" : "Transaction");
  let category: string = args.category || "";
  if (type === "transfer") {
    category = "Transfer";
  } else {
    category = sanitizeCategory(type, args.category);
    if (!category) category = inferCategory(type, title);
  }
  return {
    type,
    amount: amount || 0,
    title,
    category,
    walletName: args.walletName || "",
    walletId: args.walletId || null,
    targetWalletName: args.targetWalletName,
    targetWalletId: args.targetWalletId || null,
    date: safeTransactionDate(args.date),
    receiptUrl: args.receiptUrl || null,
  };
}

function extractTransactionFromReply(reply: string): PendingTransaction | null {
  if (!reply) return null;
  if (!/suggestTransaction|suggestTransfer|confirm_transaction|"transaction"|"action"/i.test(reply)) return null;
  const candidates: string[] = [];
  const codeMatch = reply.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (codeMatch) candidates.push(codeMatch[1]);
  for (let i = 0; i < reply.length; i++) {
    if (reply[i] !== "{") continue;
    const block = extractBalancedJson(reply, i);
    if (block) candidates.push(block);
    if (candidates.length > 10) break;
  }
  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c);
      if (parsed.name === "suggestTransaction" || parsed.name === "suggestTransfer") {
        const args = parsed.arguments || parsed.parameters || parsed;
        if (args && typeof args === "object" && !Array.isArray(args)) {
          if (parsed.name === "suggestTransfer") {
            return normalizeTransaction({
              type: "transfer",
              amount: args.amount,
              title: args.title,
              category: "Transfer",
              walletName: args.sourceWalletName,
              targetWalletName: args.targetWalletName,
              date: args.date
            });
          }
          return normalizeTransaction(args);
        }
      }
      if (parsed.action === "confirm_transaction" && parsed.transaction) {
        return normalizeTransaction(parsed.transaction);
      }
      if (parsed.transaction && typeof parsed.transaction === "object" && !Array.isArray(parsed.transaction)) {
        return normalizeTransaction(parsed.transaction);
      }
    } catch {}
  }
  return null;
}

async function resolveWalletName(name: string): Promise<string> {
  if (!name) return name;
  try {
    const res = await fetch("/api/wallets", { cache: "no-store" });
    if (res.ok) {
      const wallets = await res.json();
      const lower = name.toLowerCase().replace(/\s+/g, "");
      const exact = wallets.find((w: { name?: string }) => String(w.name || "").toLowerCase().replace(/\s+/g, "") === lower);
      if (exact) return exact.name;
      const contains = wallets.find((w: { name?: string }) => String(w.name || "").toLowerCase().includes(lower));
      if (contains) return contains.name;
      const fuzzy = wallets.find((w: { name?: string }) => lower.includes(String(w.name || "").toLowerCase().replace(/\s+/g, "")));
      if (fuzzy) return fuzzy.name;
    }
  } catch {}
  return name;
}

function isScanIntent(text: string): boolean {
  const t = text.toLowerCase().trim();
  if (!/\b(scan|pindai|struk|receipt|upload)\b/i.test(t)) return false;
  return !/\b(how|what|why|kapan|berapa|bisa|gimana|cara|bisakah|history|laporan|report)\b/i.test(t);
}

function friendlyError(msg: string): string {
  if (!msg) return "Something went wrong. Try again.";
  if (/rate limit/i.test(msg)) return "⚠️ The AI provider is busy (rate limit). Wait a moment and try again.";
  if (/bad request/i.test(msg)) return "⚠️ AI failed to process the request. Try a clearer sentence.";
  if (/api key/i.test(msg)) return "⚠️ The AI API key has an issue. Check the server configuration.";
  return msg;
}

interface ReceiptContextData {
  items?: { name?: string; price?: number }[];
  store?: string;
  total?: number;
  date?: string;
  imageUrl?: string;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return dp[n];
}

function itemMentionedInMessage(itemName: string, messageWords: string[]): boolean {
  const nameWords = itemName.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
  for (const nw of nameWords) {
    for (const mw of messageWords) {
      if (mw.length < 3) continue;
      if (mw === nw) return true;
      if (nw.includes(mw) || mw.includes(nw)) return true;
      if (levenshtein(mw, nw) <= Math.max(1, Math.floor(nw.length / 4))) return true;
    }
  }
  return false;
}

function isReceiptConfirmation(lower: string): boolean {
  return (
    /(^|\s)(ya|yes|y|ok|oke|okay|save|simpan|catat|sip|gas|lanjut|bener|benar|boleh|konfirmasi|all|semua|mantap)(\s|$|\.|!|,)/i.test(lower) ||
    /\b(dua|kedua|semua|all)\b/i.test(lower) ||
    /dua2|dua-dua|save\s+it|gaskeun|langsung|kedua/i.test(lower)
  );
}

function buildTransactionFromReceipt(message: string, rc: ReceiptContextData | null | undefined): PendingTransaction | null {
  if (!rc || !Array.isArray(rc.items) || rc.items.length === 0) return null;
  const text = message.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const isAll = isReceiptConfirmation(lower);

  const ownAmount = findAmount(text);
  if (!isAll && ownAmount && ownAmount.value >= 1000) return null;

  if (/\b(berapa|what|how|why|kapan|apakah|mana|hitung|cek|lihat|rekap|info)\b/i.test(lower) || text.includes("?")) return null;

  const messageWords = lower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 3);

  let selected: { name: string; price: number }[];
  if (isAll) {
    selected = rc.items.map((i) => ({ name: String(i.name || "Item"), price: Number(i.price) || 0 }));
  } else {
    selected = rc.items
      .filter((i) => itemMentionedInMessage(String(i.name || ""), messageWords))
      .map((i) => ({ name: String(i.name || "Item"), price: Number(i.price) || 0 }));
  }
  if (selected.length === 0) return null;

  const amount = isAll && rc.total && rc.total > 0 ? rc.total : selected.reduce((s, i) => s + i.price, 0);
  if (!amount) return null;

  const walletName = extractWalletFromText(text) || "";
  const title = selected.map((i) => i.name).join(", ") || rc.store || "Receipt";

  return {
    type: "expense",
    amount,
    title,
    category: inferCategory("expense", title),
    walletName,
    walletId: null,
    date: getLocalDateKey(),
    receiptUrl: rc.imageUrl || null,
  };
}

export default function SavageAiPage() {
  const { data: session } = useSession();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showNewChatConfirm, setShowNewChatConfirm] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<"checking" | "online" | "offline">("checking");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [langMode, setLangMode] = useState<"AUTO" | "INDONESIA" | "ENGLISH">("AUTO");

  const [pendingTransaction, setPendingTransaction] = useState<PendingTransaction | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showReceiptUpload, setShowReceiptUpload] = useState(false);
  const [receiptContext, setReceiptContext] = useState<any>(null);
  const receiptContextRef = useRef<any>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const userId = session?.user?.id || null;
  const chatHistoryKey = userId ? `savage_${userId}_chat_history` : null;

  const hasChatted = messages.length > 0;

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated || !userId) return;
    if (loadedUserIdRef.current === userId) return;
    loadedUserIdRef.current = userId;
    try {
      const savedMessages = chatHistoryKey && localStorage.getItem(chatHistoryKey);
      if (savedMessages) setMessages(JSON.parse(savedMessages));
    } catch {}
  }, [isHydrated, userId, chatHistoryKey]);

  useEffect(() => {
    if (!chatContainerRef.current) return;
    if (messages.length === 0) return;
    chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
  }, [messages, isLoading]);

  useEffect(() => {
    if (!isHydrated || loadedUserIdRef.current !== userId || !chatHistoryKey) return;
    try {
      localStorage.setItem(chatHistoryKey, JSON.stringify(messages));
    } catch {}
  }, [messages, isHydrated, userId, chatHistoryKey]);

  useEffect(() => {
    if (!isHydrated || !userId) return;
    try {
      const saved = localStorage.getItem(`savage_${userId}_lang`);
      if (saved === "INDONESIA" || saved === "ENGLISH" || saved === "AUTO") setLangMode(saved);
    } catch {}
  }, [isHydrated, userId]);

  useEffect(() => {
    if (!isHydrated || !userId) return;
    try { localStorage.setItem(`savage_${userId}_lang`, langMode); } catch {}
  }, [langMode, isHydrated, userId]);

  useEffect(() => {
    if (!isHydrated) return;
    setOllamaStatus("checking");
    fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "ping", history: [], personality: "brutal" })
    }).then(res => setOllamaStatus(res.status < 500 ? "online" : "offline"))
      .catch(() => setOllamaStatus("offline"));
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) setShowHelp(false);
    };
    if (showHelp) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showHelp]);

  useEffect(() => {
    setShowSuggestions(input.startsWith("/"));
  }, [input]);

  const cleanReply = (t: string) => (t || "").replace(/\*/g, "").replace(/_/g, "");

  const sendMessage = async (text: string, receiptUrl?: string | null, rc?: any) => {
    if (!text.trim() || isLoading) return;
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    const rcData = rc || receiptContextRef.current || receiptContext;
    const history = messages.map(m => ({ role: m.role, content: m.content }));
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text, history,
          lang: langMode === "AUTO" ? undefined : langMode,
          receiptUrl: receiptUrl || undefined,
          receiptContext: rcData
        })
      });
      const data = await res.json();
      if (!res.ok) {
        const errorMsg = data.error ? friendlyError(String(data.error)) : (data.reply || "Something went wrong. Try again.");
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: cleanReply(errorMsg), timestamp: new Date() }]);
        return;
      }

      let pendingTx: PendingTransaction | null = null;
      let openModal = false;

      const apiTx: PendingTransaction | null = data.transaction || extractTransactionFromReply(data.reply || "");
      if (apiTx) {
        pendingTx = apiTx;
        openModal = true;
      }

      if (!pendingTx) {
        const fromReceipt = rcData ? buildTransactionFromReceipt(text, rcData) : null;
        if (fromReceipt) {
          if (fromReceipt.walletName) fromReceipt.walletName = await resolveWalletName(fromReceipt.walletName);
          pendingTx = fromReceipt;
          openModal = true;
        }
      }

      if (pendingTx && receiptUrl && !pendingTx.receiptUrl) {
        pendingTx.receiptUrl = receiptUrl;
      }

      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: cleanReply(data.reply || "..."), timestamp: new Date() }]);

      if (openModal && pendingTx) {
        setPendingTransaction(pendingTx);
        setShowConfirmModal(true);
      }
    } catch {
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: "Connection error. Try again.", timestamp: new Date() }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setInput("");
    setPendingTransaction(null);
    setShowConfirmModal(false);
    setShowReceiptUpload(false);
    setReceiptContext(null);
    receiptContextRef.current = null;
    setShowHelp(false);
    if (chatContainerRef.current) chatContainerRef.current.scrollTop = 0;
    try {
      if (chatHistoryKey) localStorage.removeItem(chatHistoryKey);
    } catch {}
  };

  const handleCommand = (cmd: string) => {
    const [command, ...args] = cmd.split(" ");
    const arg = args.join(" ");

    switch (command.toLowerCase()) {
      case "help":
        setShowHelp(true);
        break;

      case "savage":
        setShowNewChatConfirm(true);
        break;

      case "scan":
        setShowReceiptUpload(true);
        break;

      case "roast":
        sendMessage(
          arg || "Roast my financial spending this week brutally and sarcastically"
        );
        break;

      case "record":
        sendMessage(arg || "I want to record a transaction");
        break;

      case "balance":
        sendMessage(arg || "How much money do I have right now?");
        break;

      case "summary":
        sendMessage(arg || "Give me a monthly summary of my finances");
        break;

      case "spending":
        sendMessage(arg || "What did I spend on this month?");
        break;

      case "weekly":
        sendMessage(arg || "How much did I spend this week?");
        break;

      default:
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: "assistant",
            content: "Command not recognized.",
            timestamp: new Date(),
          },
        ]);
        break;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw) return;

    if (raw.startsWith("/")) {
      handleCommand(raw.slice(1));
      return;
    }

    if (isScanIntent(raw)) {
      setShowReceiptUpload(true);
      return;
    }

    sendMessage(raw);
  };

  const handleCommandClick = (c: Command) => {
    setShowHelp(false);
    if (c.id === "record") {
      sendMessage("I want to record a transaction");
      return;
    }
    if (/\bscan\b/i.test(c.example || "") || /\bstruk\b/i.test(c.example || "")) {
      setShowReceiptUpload(true);
      return;
    }
    setInput(c.example || c.cmd);
    inputRef.current?.focus();
  };

  const handleQuickAction = (message: string) => {
    if (message === "I want to scan a receipt") { setShowReceiptUpload(true); return; }
    sendMessage(message);
  };

  const handleUploadComplete = (imageUrl: string, receiptData: any) => {
    const items = receiptData?.items || [];
    const itemList = items.length > 0 ? items.map((i: any) => `- ${i.name}: Rp ${(i.price || 0).toLocaleString("id-ID")}`).join("\n") : "";
    const storeName = receiptData?.store || "";
    const totalAmount = receiptData?.total || 0;
    const receiptMsg = items.length > 0
      ? `Receipt uploaded successfully!\n${storeName ? `🏪 ${storeName}\n` : ""}${itemList ? `\n${itemList}\n` : ""}${totalAmount ? `\n💰 Total: Rp ${totalAmount.toLocaleString("id-ID")}` : ""}\n\nNow tell me which items you bought and which wallet to use.`
      : "Receipt uploaded, but I couldn't read the items. Try a clearer photo, or type manually: `record [item] [price]`.";
    setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", content: receiptMsg, timestamp: new Date() }]);
    const nextContext = { items: items, store: storeName, total: totalAmount, date: receiptData?.date || "", imageUrl };
    receiptContextRef.current = nextContext;
    setReceiptContext(nextContext);
  };

  const handleTransactionSaved = () => {
    setMessages(prev => [...prev, { id: (Date.now() + 2).toString(), role: "assistant", content: "Transaction recorded! ✅", timestamp: new Date() }]);
    setPendingTransaction(null);
    setReceiptContext(null);
    receiptContextRef.current = null;
    notifyDataUpdated();
  };

  const formatTime = (date: string | number | Date) => {
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(d);
  };

  const filteredCommands = input.startsWith("/")
    ? COMMANDS.filter(c => c.cmd.toLowerCase().includes(input.slice(1).toLowerCase()) || c.desc.toLowerCase().includes(input.slice(1).toLowerCase()))
    : [];

  const statusCfg = {
    checking: { color: "bg-zinc-500", label: "CONNECTING..." },
    online: { color: "bg-white", label: "ONLINE" },
    offline: { color: "bg-zinc-700", label: "OFFLINE" },
  };

  return (
    <div className="flex h-[100dvh] w-full bg-[#050505] text-white overflow-hidden font-sans relative flex-col">
      {/* Ambient glows */}
      <div className="pointer-events-none absolute -top-40 -right-40 w-[500px] h-[500px] bg-white/[0.02] rounded-full blur-[160px] z-0" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 w-[420px] h-[420px] bg-white/[0.015] rounded-full blur-[160px] z-0" />

      {/* HEADER */}
      <div className="flex shrink-0 border-b border-white/[0.06] z-30">
        <div className="hidden md:flex w-64 h-28 items-center px-8 bg-[#050505] border-r border-white/5">
          <h1 className="text-2xl font-serif tracking-widest text-white">
            SAKUIN<span className="text-zinc-400">.</span>
          </h1>
        </div>
        <header className="flex-1 h-20 md:h-28 flex items-center justify-between px-4 md:px-6 lg:px-10 bg-[#050505]/60 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full border border-white/[0.08] flex items-center justify-center">
                <Flame size={18} className="text-zinc-300" />
              </div>
              <div>
                <div className="flex items-baseline gap-2.5">
                  <h1 className="text-xl font-serif tracking-wide text-white">Savage</h1>
                  <span className="text-[9px] font-mono text-zinc-500 tracking-[0.25em] uppercase">AI</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className={cn("w-1.5 h-1.5 rounded-full", statusCfg[ollamaStatus].color)} />
                  <span className="hidden sm:block text-[8px] font-mono text-zinc-600 tracking-[0.15em]">{statusCfg[ollamaStatus].label}</span>
                  <span className="hidden lg:block text-[8px] font-mono text-zinc-700 tracking-[0.15em]">· Financial Intelligence</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 p-1 rounded-full bg-white/[0.03] border border-white/[0.08]">
              {([
                { key: "AUTO", label: "Auto" },
                { key: "INDONESIA", label: "ID" },
                { key: "ENGLISH", label: "EN" },
              ] as const).map(o => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => setLangMode(o.key)}
                  title={o.key === "AUTO" ? "Auto: follow your language" : o.key === "INDONESIA" ? "Always reply in Indonesian" : "Always reply in English"}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[8px] font-mono uppercase tracking-widest transition-all",
                    langMode === o.key ? "bg-white text-black" : "text-zinc-500 hover:text-white"
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowHelp(true)}
              className="p-2.5 rounded-full bg-white/[0.03] border border-white/[0.08] hover:bg-white/[0.06] hover:border-white/[0.12] transition-all text-zinc-500 hover:text-zinc-200"
              title="Commands"
            >
              <Command size={14} />
            </button>
          </div>
        </header>
      </div>

      {/* MAIN */}
      <div className="flex flex-1 overflow-hidden relative z-10">
        <Sidebar hideLogo />

        <main className="flex-1 h-full overflow-hidden relative flex flex-col pb-16 md:pb-0 w-full max-w-full">

          {/* CHAT AREA */}
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] [overflow-anchor:auto]">
            {!hasChatted ? (
              /* === WELCOME SCREEN - EDITORIAL SPLIT === */
              <div className="flex min-h-full">
                <div className="m-auto w-full max-w-6xl px-4 sm:px-6 lg:px-10 py-8 md:py-10 flex flex-col gap-8 md:gap-10">

                  {/* HERO SPLIT */}
                  <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-center">

                    {/* Left: copy */}
                    <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-5">
                      {/* Eyebrow pill */}
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-white/[0.1] bg-white/[0.02]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        <span className="text-[9px] font-mono uppercase tracking-[0.25em] text-zinc-400">Savage AI</span>
                        <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">Online</span>
                      </motion.div>

                      {/* Headline */}
                      <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.05 }}
                      >
                        <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif tracking-tight leading-[1.02] text-white">
                          Your Money.
                          <br />
                          <span className="text-zinc-500">Your Roast.</span>
                        </h1>
                      </motion.div>

                      {/* Subtitle */}
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.6, delay: 0.15 }}
                        className="text-zinc-400 text-sm md:text-[15px] max-w-md font-light leading-relaxed"
                      >
                        Track transactions, monitor balances, scan receipts — then get roasted for every impulse buy. Ask anything, no filter.
                      </motion.p>

                      {/* CTA */}
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                        className="flex flex-col sm:flex-row items-center lg:items-center gap-4 sm:gap-5 pt-1"
                      >
                        <button
                          onClick={() => inputRef.current?.focus()}
                          className="group inline-flex items-center gap-3 px-8 py-4 rounded-full bg-white text-black text-[10px] font-bold uppercase tracking-[0.2em] transition-all hover:bg-zinc-200 hover:scale-105 active:scale-95 shadow-[0_0_40px_rgba(255,255,255,0.2)]"
                        >
                          Start Chat
                          <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                        </button>
                        <button
                          onClick={() => setShowHelp(true)}
                          className="group relative inline-flex items-center gap-2 text-zinc-400 hover:text-white text-[11px] tracking-[0.4em] uppercase font-light transition-colors duration-500 py-2"
                        >
                          View Commands
                          <span className="absolute bottom-0 left-0 h-px w-0 bg-zinc-400 transition-all duration-500 group-hover:w-full group-hover:bg-white" />
                        </button>
                      </motion.div>
                    </div>

                    {/* Right: receipt composition */}
                    <div className="hidden lg:block">
                      <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: 0.25 }}
                        className="relative w-full max-w-xs mx-auto"
                      >
                        <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-3 rounded-2xl border border-white/[0.06]" />
                        <div className="absolute inset-0 -translate-x-2 translate-y-6 -rotate-2 rounded-2xl border border-white/[0.04]" />
                        <div className="relative rounded-2xl border border-white/[0.1] bg-[#0a0a0a] shadow-[0_24px_80px_rgba(0,0,0,0.7)] p-5">
                          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                            <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-400">Monthly Report</span>
                            <span className="text-[9px] font-mono tracking-widest text-zinc-600">AUG 26</span>
                          </div>
                          <div className="py-3 flex flex-col gap-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-400">GoFood · 12x</span>
                              <span className="text-zinc-200">−480.5k</span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-400">Netflix · subscribe</span>
                              <span className="text-zinc-200">−79k</span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-400">Salary in</span>
                              <span className="text-white font-medium">+5.2jt</span>
                            </div>
                          </div>
                          <div className="border-t border-dashed border-white/[0.1] pt-3 flex items-center justify-between">
                            <span className="text-[9px] font-mono uppercase tracking-widest text-zinc-500">Net Balance</span>
                            <span className="text-lg font-serif text-white">4.6jt</span>
                          </div>
                          <div className="mt-3 rounded-lg border border-white/[0.08] bg-white/[0.03] py-2 text-center">
                            <span className="text-[8px] font-mono uppercase tracking-[0.35em] text-zinc-500">— Ran Over by Savage —</span>
                          </div>
                        </div>
                        <div className="absolute -right-6 -top-4 rotate-3 rounded-xl border border-white/[0.1] bg-[#0d0d0d] px-3 py-2 shadow-2xl">
                          <span className="block text-[8px] font-mono uppercase tracking-widest text-zinc-500">Impulse spending</span>
                          <span className="block text-sm font-medium text-white mt-0.5">−480.5k</span>
                        </div>
                        <div className="absolute -left-8 -bottom-5 -rotate-2 rounded-xl border border-white/[0.1] bg-[#0d0d0d] px-3 py-2 shadow-2xl">
                          <span className="block text-[8px] font-mono uppercase tracking-widest text-zinc-500">Salary in</span>
                          <span className="block text-sm font-medium text-white mt-0.5">+5.2jt</span>
                        </div>
                      </motion.div>
                    </div>
                  </div>

                  {/* MISSIONS */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.3 }}
                    className="w-full"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-600">{'// Missions'}</span>
                      <div className="h-px flex-1 bg-gradient-to-r from-white/[0.08] to-transparent" />
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {MISSIONS.slice(0, 4).map((m, i) => (
                        <motion.button
                          key={m.label}
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.35 + i * 0.05, duration: 0.35 }}
                          onClick={() => handleQuickAction(m.message)}
                          className="group relative p-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] text-left transition-all duration-200 hover:bg-white/[0.05] hover:border-white/[0.14] hover:-translate-y-0.5 active:scale-[0.98]"
                        >
                          <div className="w-10 h-10 rounded-xl border border-white/[0.08] bg-white/[0.04] flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-110">
                            <m.icon size={16} className="text-zinc-300" />
                          </div>
                          <h3 className="text-sm font-medium text-zinc-100 mb-1">{m.label}</h3>
                          <p className="text-xs text-zinc-500 leading-snug">{m.desc}</p>
                        </motion.button>
                      ))}
                    </div>
                    <motion.button
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.55, duration: 0.35 }}
                      onClick={() => handleQuickAction(MISSIONS[4].message)}
                      className="group relative mt-2.5 flex items-center gap-4 w-full p-4 sm:p-5 rounded-2xl border border-white/[0.1] bg-gradient-to-r from-white/[0.04] via-white/[0.02] to-transparent text-left transition-all duration-200 hover:border-white/[0.2] hover:from-white/[0.06] active:scale-[0.99]"
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-xl border border-white/[0.12] bg-white/[0.06] flex items-center justify-center">
                        <Flame size={20} className="text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm sm:text-base font-medium text-white">{MISSIONS[4].label}</h3>
                        <p className="text-xs text-zinc-500 leading-snug mt-0.5">{MISSIONS[4].desc}</p>
                      </div>
                      <div className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-zinc-500 group-hover:text-white transition-colors shrink-0">
                        Start
                        <ArrowRight size={12} className="transition-transform group-hover:translate-x-1" />
                      </div>
                    </motion.button>
                  </motion.div>

                  {/* Quick prompts */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.45 }}
                    className="flex flex-wrap gap-2 justify-center lg:justify-start"
                  >
                    {quickPrompts.map(q => (
                      <button
                        key={q}
                        onClick={() => sendMessage(q)}
                        className="px-4 py-2 rounded-full border border-white/[0.08] text-[10px] font-mono text-zinc-500 hover:text-white hover:border-white/20 hover:bg-white/[0.03] transition-all"
                      >
                        {q}
                      </button>
                    ))}
                  </motion.div>
                </div>
              </div>
            ) : (
              /* === CHAT VIEW === */
              <div className="p-4 lg:p-6 pb-4 w-full max-w-full">
                <div className="w-full max-w-3xl mx-auto flex flex-col gap-3">

                  <AnimatePresence initial={false}>
                    {messages.map((msg) => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className={cn("flex w-full gap-2.5", msg.role === "user" ? "justify-end" : "justify-start")}
                      >
                        {msg.role === "assistant" && (
                          <div className="shrink-0 w-7 h-7 rounded-full border border-white/[0.08] flex items-center justify-center mt-0.5">
                            <Bot size={12} className="text-zinc-400" />
                          </div>
                        )}
                        <div className={cn("max-w-[80%] md:max-w-[70%] flex flex-col", msg.role === "user" ? "items-end" : "items-start")}>
                          <div className={cn(
                            "px-4 py-3 text-sm leading-relaxed",
                            msg.role === "user"
                              ? "bg-white text-black rounded-2xl rounded-br-md"
                              : "bg-white/[0.03] border border-white/[0.06] rounded-2xl rounded-bl-md text-zinc-300"
                          )}>
                            {msg.content}
                          </div>
                          <span className="text-[8px] font-mono text-zinc-700 mt-1 px-1">{formatTime(msg.timestamp)}</span>
                        </div>
                        {msg.role === "user" && (
                          <div className="shrink-0 w-7 h-7 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mt-0.5">
                            <User size={12} className="text-zinc-400" />
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start gap-2.5"
                    >
                      <div className="shrink-0 w-7 h-7 rounded-full border border-white/[0.08] flex items-center justify-center">
                        <Bot size={12} className="text-zinc-400" />
                      </div>
                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl rounded-bl-md px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex gap-1">
                            {[0, 0.2, 0.4].map((d, i) => (
                              <motion.span
                                key={i}
                                animate={{ opacity: [0, 1, 0] }}
                                transition={{ repeat: Infinity, duration: 1.2, delay: d }}
                                className="w-1.5 h-1.5 rounded-full bg-zinc-500"
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500 tracking-wider uppercase">Thinking</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            )}
          </div>

          {/* INPUT BAR */}
          <div className="shrink-0 border-t border-white/[0.05] bg-[#050505]/85 backdrop-blur-xl px-4 lg:px-8 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] w-full max-w-full">
            <div className="w-full max-w-3xl mx-auto relative">
              <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
                <div className="flex-1 min-w-0 flex items-center gap-2.5 bg-white/[0.04] border border-white/[0.08] rounded-full pl-3 pr-1.5 py-1.5 focus-within:border-white/[0.18] focus-within:bg-white/[0.05] transition-all">
                  <button
                    type="button"
                    onClick={() => setShowNewChatConfirm(true)}
                    disabled={isLoading}
                    title="Start a new chat"
                    className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 border border-white/[0.08] hover:text-white hover:bg-white/[0.06] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onFocus={() => { if (input.startsWith("/")) setShowSuggestions(true); }}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    placeholder={hasChatted ? "Record, ask, or type /savage to start a new chat..." : "Ask anything about your finances..."}
                    disabled={isLoading}
                    className="w-full min-w-0 bg-transparent text-base sm:text-sm text-white outline-none placeholder:text-zinc-700 font-mono disabled:opacity-50"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowReceiptUpload(true)}
                      disabled={isLoading}
                      className="p-2 rounded-full text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-all disabled:opacity-40"
                      title="Upload receipt"
                    >
                      <Camera size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHelp(true)}
                      className="p-2 rounded-full text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-all"
                      title="Commands"
                    >
                      <Command size={14} />
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="shrink-0 w-11 h-11 rounded-full bg-white text-black hover:bg-zinc-200 disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center transition-all active:scale-90"
                >
                  {isLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </form>

              {/* Command suggestions */}
              {showSuggestions && filteredCommands.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute bottom-full left-0 right-0 mb-2 bg-[#0a0a0a] border border-white/[0.08] rounded-2xl overflow-hidden shadow-2xl"
                >
                  <div className="px-4 py-2.5 border-b border-white/[0.05]">
                    <p className="text-[8px] font-mono text-zinc-600 uppercase tracking-wider">Commands</p>
                  </div>
                  {filteredCommands.map(c => (
                    <button
                      key={c.cmd}
                      type="button"
                      onMouseDown={() => handleCommandClick(c)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors text-left"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-mono text-zinc-300 truncate">{c.cmd}</p>
                        <p className="text-[9px] text-zinc-600">{c.desc}</p>
                      </div>
                      <ChevronDown size={10} className="text-zinc-700 -rotate-90 shrink-0" />
                    </button>
                  ))}
                </motion.div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* HELP MODAL */}
      <AnimatePresence>
        {showHelp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <motion.div
              ref={helpRef}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
              className="w-full max-w-lg bg-[#0a0a0a] border border-white/[0.08] rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.05]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full border border-white/[0.08] flex items-center justify-center">
                    <Command size={13} className="text-zinc-300" />
                  </div>
                  <div>
                    <h2 className="text-sm font-serif text-zinc-100 tracking-wide">Commands</h2>
                    <p className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">Everything Savage AI can do</p>
                  </div>
                </div>
                <button onClick={() => setShowHelp(false)} className="p-1.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-zinc-500 hover:text-zinc-200 transition-colors">
                  <X size={13} />
                </button>
              </div>
              <div className="p-2 max-h-[55vh] overflow-y-auto [&::-webkit-scrollbar]:hidden">
                {COMMANDS.map((c, i) => (
                  <motion.button
                    key={c.cmd}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => handleCommandClick(c)}
                    className="w-full flex items-center gap-4 p-3 rounded-xl hover:bg-white/[0.03] transition-colors text-left group"
                  >
                    <span className="text-[10px] font-mono text-zinc-600 shrink-0 w-8">{`/${String(i + 1).padStart(2, "0")}`}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono text-zinc-300 truncate">{c.cmd}</p>
                      <p className="text-[9px] text-zinc-600">{c.desc}</p>
                    </div>
                    <ChevronDown size={10} className="text-zinc-700 -rotate-90 shrink-0" />
                  </motion.button>
                ))}
              </div>
              <div className="p-3 border-t border-white/[0.05] bg-white/[0.02]">
                <p className="text-[8px] text-zinc-700 font-mono text-center tracking-wider uppercase">Type / in the input for quick access</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NEW CHAT CONFIRM POPUP */}
      <AnimatePresence>
        {showNewChatConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="relative w-full max-w-sm bg-[#0a0a0a] border border-white/[0.08] rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] pointer-events-none" />

              <div className="relative z-10 p-6 flex flex-col items-center text-center gap-4">
                <div className="w-14 h-14 rounded-full border border-white/[0.08] flex items-center justify-center">
                  <RotateCcw size={22} className="text-zinc-300" />
                </div>

                <div>
                  <h2 className="text-xl font-serif tracking-tight text-white">
                    Start a New Chat?
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed max-w-[260px]">
                    Your chat history will be{" "}
                    <span className="text-white font-medium">permanently deleted</span>.
                    Are you sure you want to start fresh?
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full mt-1">
                  <button
                    onClick={() => setShowNewChatConfirm(false)}
                    className="flex-1 py-3 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 border border-white/[0.1] hover:text-white hover:border-white/20 active:scale-[0.98] transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => { setShowNewChatConfirm(false); handleNewChat(); }}
                    className="flex-1 py-3 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] text-black bg-white hover:bg-zinc-200 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw size={12} />
                    Start
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <TransactionConfirmModal
        isOpen={showConfirmModal}
        onClose={() => { setShowConfirmModal(false); setPendingTransaction(null); setReceiptContext(null); receiptContextRef.current = null; }}
        onSaved={handleTransactionSaved}
        transaction={pendingTransaction}
      />

      <ReceiptUploadModal
        isOpen={showReceiptUpload}
        onClose={() => setShowReceiptUpload(false)}
        onUploadComplete={handleUploadComplete}
      />
    </div>
  );
}
