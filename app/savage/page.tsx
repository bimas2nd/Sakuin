'use client';

import React, { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pen, Wallet, ChartBarBig, Flame, Send, Loader2, Sparkles,
  Terminal, Camera, Command, User, Bot,
  Receipt, TrendingDown, ChevronDown,
  X, Zap, PieChart, Gauge, Sword, Crosshair,
  Skull, Eye, Radio, ZapOff
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TransactionConfirmModal } from "@/components/modals/transaction-confirm-modal";
import { ReceiptUploadModal } from "@/components/modals/receipt-upload-modal";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface PendingTransaction {
  type: "income" | "expense";
  amount: number;
  title: string;
  category: string;
  walletName: string;
  walletId: string | null;
  date: string;
  receiptUrl?: string | null;
}

const COMMANDS = [
  { cmd: "Record [item] [price]", desc: "Catat pengeluaran atau pemasukan", icon: Pen, example: "Record lunch 35k" },
  { cmd: "Check balance", desc: "Cek saldo & net worth semua dompet", icon: Wallet, example: "How much money do I have?" },
  { cmd: "Monthly summary", desc: "Ringkasan keuangan bulan ini", icon: PieChart, example: "Give me a monthly summary" },
  { cmd: "Scan receipt", desc: "Upload foto struk biar AI bacain", icon: Receipt, example: "Scan this receipt" },
  { cmd: "Roast me", desc: "Diejekin sama AI soal pengeluaran lo", icon: Flame, example: "Roast my spending habits!" },
  { cmd: "Spending by category", desc: "Lihat pengeluaran per kategori", icon: Gauge, example: "What did I spend on this month?" },
  { cmd: "Weekly report", desc: "Ringkasan 7 hari terakhir", icon: TrendingDown, example: "How much did I spend this week?" },
  { cmd: "Commands", desc: "Liat semua yang bisa AI lakuin", icon: Command, example: "/help" },
];

const MISSIONS = [
  {
    icon: Sword, label: "Record",
    desc: "Catat pemasukan/pengeluaran",
    detail: "lunch 35k | gaji 5jt",
    gradient: "from-blue-600/30 to-blue-900/10",
    border: "border-blue-500/20", iconBg: "bg-blue-500/15", iconColor: "text-blue-400",
    ring: "ring-blue-500/20",
    message: "I want to record a transaction"
  },
  {
    icon: Crosshair, label: "Balance",
    desc: "Cek saldo & net worth",
    detail: "Total aset - hutang",
    gradient: "from-emerald-600/30 to-emerald-900/10",
    border: "border-emerald-500/20", iconBg: "bg-emerald-500/15", iconColor: "text-emerald-400",
    ring: "ring-emerald-500/20",
    message: "What's my current balance across all wallets?"
  },
  {
    icon: Eye, label: "Report",
    desc: "Ringkasan keuangan detail",
    detail: "Harian | Mingguan | Bulanan",
    gradient: "from-violet-600/30 to-violet-900/10",
    border: "border-violet-500/20", iconBg: "bg-violet-500/15", iconColor: "text-violet-400",
    ring: "ring-violet-500/20",
    message: "Give me a detailed monthly summary of my finances"
  },
  {
    icon: Radio, label: "Scan",
    desc: "Upload foto struk",
    detail: "AI bacain otomatis",
    gradient: "from-amber-600/30 to-amber-900/10",
    border: "border-amber-500/20", iconBg: "bg-amber-500/15", iconColor: "text-amber-400",
    ring: "ring-amber-500/20",
    message: "I want to scan a receipt"
  },
  {
    icon: Skull, label: "Roast",
    desc: "Dibakar AI savage",
    detail: "Siap-siap kena sarkas!",
    gradient: "from-red-600/30 to-rose-900/10",
    border: "border-red-500/20", iconBg: "bg-red-500/15", iconColor: "text-red-400",
    ring: "ring-red-500/20",
    message: "Roast my spending habits!"
  },
];

const PERSONALITIES = [
  { id: "brutal" as const, label: "TOUGH", emoji: "🔥", tagline: "Sarkas & no-filter", color: "red" },
  { id: "normal" as const, label: "NORMAL", emoji: "😐", tagline: "Friendly & casual", color: "blue" },
  { id: "professional" as const, label: "PRO", emoji: "🤓", tagline: "Formal & data-driven", color: "emerald" },
];

const personalityStyles: Record<string, { activeBg: string, activeBorder: string, border: string, text: string, glow: string }> = {
  red: { activeBg: "bg-red-500/15", activeBorder: "border-red-500/40", border: "border-red-500/20", text: "text-red-400", glow: "shadow-red-500/10" },
  blue: { activeBg: "bg-blue-500/15", activeBorder: "border-blue-500/40", border: "border-blue-500/20", text: "text-blue-400", glow: "shadow-blue-500/10" },
  emerald: { activeBg: "bg-emerald-500/15", activeBorder: "border-emerald-500/40", border: "border-emerald-500/20", text: "text-emerald-400", glow: "shadow-emerald-500/10" },
};

const quickPrompts = [
  "Record my lunch for 35k",
  "What's my net worth?",
  "How much did I spend this month?",
  "Roast my spending habits!",
  "I just got paid 5 million",
  "Scan a receipt for me"
];

export default function SavageAiPage() {
  const { data: session } = useSession();
  const userName = session?.user?.name?.split(" ")[0] || "Buddy";

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [personality, setPersonality] = useState<"brutal" | "normal" | "professional">("brutal");
  const [showHelp, setShowHelp] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<"checking" | "online" | "offline">("checking");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [pendingTransaction, setPendingTransaction] = useState<PendingTransaction | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showReceiptUpload, setShowReceiptUpload] = useState(false);
  const [receiptImageUrl, setReceiptImageUrl] = useState<string | null>(null);
  const [receiptContext, setReceiptContext] = useState<any>(null);
  const [isSendingWithReceipt, setIsSendingWithReceipt] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);

  const hasChatted = messages.length > 0;

  useEffect(() => {
    if (!chatContainerRef.current) return;
    chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
  }, [messages, isLoading]);

  useEffect(() => {
    setOllamaStatus("checking");
    fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "ping", history: [], personality: "normal" })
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

  const sendMessage = async (text: string, receiptUrl?: string | null, rc?: any) => {
    if (!text.trim() || isLoading) return;
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    const rcData = rc || receiptContext;
    const history = messages.map(m => ({ role: m.role, content: m.content }));
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text, history, personality,
          receiptUrl: receiptUrl || undefined,
          receiptContext: rcData
        })
      });
      const data = await res.json();
      if (data.action === "confirm_transaction" && data.transaction) {
        setPendingTransaction(data.transaction);
        setShowConfirmModal(true);
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: data.reply || "...", timestamp: new Date() }]);
      } else {
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: data.reply || "...", timestamp: new Date() }]);
      }
    } catch {
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: "Connection error. Try again.", timestamp: new Date() }]);
    } finally {
      setIsLoading(false);
      setIsSendingWithReceipt(false);
      setReceiptContext(null);
      setReceiptImageUrl(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input.startsWith("/") ? input.slice(1) : input);
  };

  const handleCommandClick = (cmd: string) => {
    setShowHelp(false);
    setInput(cmd);
    inputRef.current?.focus();
  };

  const handleQuickAction = (message: string) => {
    if (message === "I want to scan a receipt") { setShowReceiptUpload(true); return; }
    sendMessage(message);
  };

  const handleUploadComplete = (imageUrl: string, receiptData: any) => {
    setReceiptImageUrl(imageUrl);
    const items = receiptData?.items || [];
    const itemList = items.length > 0 ? items.map((i: any) => `- ${i.name}: Rp ${(i.price || 0).toLocaleString("id-ID")}`).join("\n") : "";
    const storeName = receiptData?.store || "";
    const totalAmount = receiptData?.total || 0;
    const receiptMsg = `Upload struk berhasil!\n${storeName ? `🏪 ${storeName}\n` : ""}${itemList ? `\n${itemList}\n` : ""}${totalAmount ? `\n💰 Total: Rp ${totalAmount.toLocaleString("id-ID")}` : ""}\n\nSekarang bilang ke gw, lo beli apa aja dan bayar pake apa?`;
    setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", content: receiptMsg, timestamp: new Date() }]);
    setReceiptContext({ items: items, store: storeName, total: totalAmount, imageUrl });
  };

  const handleTransactionSaved = () => {
    setMessages(prev => [...prev, { id: (Date.now() + 2).toString(), role: "assistant", content: "Transaksi udah dicatet! ✅", timestamp: new Date() }]);
    setPendingTransaction(null);
  };

  const formatTime = (date: Date) =>
    new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(date);

  const filteredCommands = input.startsWith("/")
    ? COMMANDS.filter(c => c.cmd.toLowerCase().includes(input.slice(1).toLowerCase()) || c.desc.toLowerCase().includes(input.slice(1).toLowerCase()))
    : [];

  const statusCfg = {
    checking: { color: "bg-yellow-500", label: "CONNECTING..." },
    online: { color: "bg-emerald-500", label: "ONLINE" },
    offline: { color: "bg-red-500", label: "OFFLINE" },
  };

  const person = PERSONALITIES.find(p => p.id === personality)!;

  return (
    <div className="flex h-screen w-full bg-[#07070a] text-white overflow-hidden font-sans relative flex-col">
      {/* Noise overlay */}
      <div className="absolute inset-0 opacity-[0.015] pointer-events-none z-50" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")" }} />

      {/* Grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] pointer-events-none -z-10" />

      {/* Red glow */}
      <div className="absolute top-[-200px] right-[-200px] w-[600px] h-[600px] bg-red-500/[0.03] rounded-full blur-[200px] pointer-events-none -z-10 overflow-hidden" />
      <div className="absolute bottom-[-200px] left-[-200px] w-[500px] h-[500px] bg-orange-500/[0.02] rounded-full blur-[200px] pointer-events-none -z-10 overflow-hidden" />

      {/* HEADER */}
      <div className="flex shrink-0 border-b border-white/5 z-30">
        <div className="hidden md:flex w-64 h-28 items-center px-8 border-r border-white/5">
          <h1 className="text-2xl font-serif tracking-widest text-white">
            SAKUIN<span className="text-emerald-500">.</span>
          </h1>
        </div>
        <header className="flex-1 h-20 md:h-28 flex items-center justify-between px-4 md:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500/20 to-red-600/5 border border-red-500/20 flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.1)]">
                <Flame size={18} className="text-red-500" />
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <h1 className="text-xl font-black tracking-tight text-white">
                    SAVAGE
                  </h1>
                  <span className="text-[10px] font-bold text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded tracking-[0.2em]">
                    AI
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn("w-1.5 h-1.5 rounded-full", statusCfg[ollamaStatus].color)} />
                  <span className="text-[8px] font-mono text-zinc-600 tracking-[0.15em]">{statusCfg[ollamaStatus].label}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
              <span className="text-[10px] font-mono text-zinc-500">{person.emoji}</span>
              <span className={cn("text-[9px] font-bold tracking-wider", personalityStyles[person.color].text)}>{person.label}</span>
            </div>
            <button
              onClick={() => setShowHelp(true)}
              className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-white/[0.1] transition-all text-zinc-500 hover:text-zinc-200"
            >
              <Command size={14} />
            </button>
          </div>
        </header>
      </div>

      {/* MAIN */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar hideLogo />

        <main className="flex-1 h-full overflow-hidden relative flex flex-col pb-16 md:pb-0 w-full max-w-full">

          {/* CHAT AREA */}
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] [overflow-anchor:auto]">
            {!hasChatted ? (
              /* === WELCOME SCREEN - BRANDING HERO === */
              <div className="flex flex-col items-center justify-center h-full px-4 sm:px-6">
                <div className="flex flex-col items-center gap-6 w-full max-w-full sm:max-w-2xl">

                  {/* Hero branding */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    className="relative text-center"
                  >
                    {/* Glow behind */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-red-500/[0.06] rounded-full blur-[100px]" />

                    <div className="relative">
                      <div className="flex items-center justify-center gap-4 mb-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500/20 to-red-600/5 border border-red-500/20 flex items-center justify-center shadow-[0_0_30px_rgba(239,68,68,0.15)]">
                          <Flame size={26} className="text-red-500" />
                        </div>
                        <div className="h-10 w-px bg-white/[0.06]" />
                        <div className="flex flex-col items-start">
                          <span className="text-[10px] font-mono text-zinc-600 tracking-[0.2em]">YOUR FINANCIAL</span>
                          <span className="text-[10px] font-mono text-zinc-600 tracking-[0.2em]">INTELLIGENCE</span>
                        </div>
                      </div>

                      <h1 className="text-6xl sm:text-7xl md:text-8xl font-black tracking-tighter text-white leading-none mb-2">
                        SAVAGE
                      </h1>
                      <div className="flex items-center justify-center gap-3">
                        <div className="h-[1px] w-12 bg-gradient-to-r from-transparent to-red-500/30" />
                        <span className="text-lg sm:text-xl font-bold text-red-500 tracking-[0.3em]">A I</span>
                        <div className="h-[1px] w-12 bg-gradient-to-r from-red-500/30 to-transparent" />
                      </div>
                      <p className="text-xs text-zinc-600 font-mono mt-4 max-w-md mx-auto leading-relaxed">
                        Record transactions, track spending, scan receipts, and get roasted.
                      </p>
                    </div>
                  </motion.div>

                  {/* Mission cards */}
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 w-full mt-2"
                  >
                    {MISSIONS.map((m, i) => (
                      <motion.button
                        key={m.label}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.35 + i * 0.06 }}
                        onClick={() => handleQuickAction(m.message)}
                        className={cn(
                          "group relative p-3.5 rounded-xl bg-gradient-to-br border text-left transition-all duration-200",
                          "hover:scale-[1.03] hover:border-white/20 active:scale-[0.98]",
                          m.gradient, m.border
                        )}
                      >
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center mb-2.5 transition-transform group-hover:scale-110 group-hover:rotate-3",
                          m.iconBg
                        )}>
                          <m.icon size={14} className={m.iconColor} />
                        </div>
                        <h3 className="text-xs font-semibold text-zinc-200 mb-0.5">{m.label}</h3>
                        <p className="text-[9px] text-zinc-500 leading-tight">{m.detail}</p>
                      </motion.button>
                    ))}
                  </motion.div>

                  {/* Quick prompts */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.7 }}
                    className="flex flex-wrap gap-1.5 justify-center"
                  >
                    {quickPrompts.slice(0, 4).map((q, i) => (
                      <button
                        key={q}
                        onClick={() => sendMessage(q)}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-white/[0.12] text-[10px] font-mono text-zinc-500 hover:text-zinc-300 transition-all"
                      >
                        {q}
                      </button>
                    ))}
                  </motion.div>

                  {/* Personality selector inline */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.8 }}
                    className="flex items-center gap-2"
                  >
                    <span className="text-[8px] font-mono text-zinc-700 tracking-[0.15em] uppercase">Mode</span>
                    {PERSONALITIES.map(p => {
                      const ps = personalityStyles[p.color];
                      return (
                        <button
                          key={p.id}
                          onClick={() => setPersonality(p.id)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-wider border transition-all",
                            personality === p.id
                              ? cn(ps.activeBg, ps.activeBorder, "text-white")
                              : "border-white/[0.06] text-zinc-600 hover:text-zinc-400 hover:border-white/[0.1]"
                          )}
                        >
                          {p.emoji} {p.label}
                        </button>
                      );
                    })}
                  </motion.div>
                </div>
              </div>
            ) : (
              /* === CHAT VIEW === */
              <div className="p-4 lg:p-6 pb-4 w-full max-w-full">
                <div className="w-full max-w-3xl mx-auto flex flex-col gap-3">
                  {/* Floating branding indicator */}
                  <div className="flex items-center gap-2 px-3 py-2 mb-2">
                    <Flame size={12} className="text-red-500" />
                    <span className="text-[10px] font-bold text-zinc-500 tracking-[0.2em]">SAVAGE AI</span>
                    <span className={cn("text-[8px] font-mono px-1.5 py-0.5 rounded", personalityStyles[person.color].text, personalityStyles[person.color].activeBg)}>
                      {person.emoji} {person.label}
                    </span>
                    <div className="flex-1" />
                    <span className="text-[8px] font-mono text-zinc-700">/{person.tagline}</span>
                  </div>

                  <AnimatePresence initial={false}>
                    {messages.map((msg) => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className={cn("flex w-full gap-2.5", msg.role === "user" ? "justify-end" : "justify-start")}
                      >
                        {msg.role === "assistant" && (
                          <div className="shrink-0 w-7 h-7 rounded-lg bg-gradient-to-br from-red-500/15 to-red-600/5 border border-red-500/15 flex items-center justify-center mt-0.5 shadow-[0_0_10px_rgba(239,68,68,0.05)]">
                            <Bot size={12} className="text-red-500" />
                          </div>
                        )}
                        <div className={cn("max-w-[80%] md:max-w-[70%] flex flex-col", msg.role === "user" ? "items-end" : "items-start")}>
                          <div className={cn(
                            "p-3.5 rounded-xl text-sm leading-relaxed",
                            msg.role === "user"
                              ? "bg-zinc-800/80 border border-white/[0.06] rounded-br-sm text-zinc-200"
                              : "bg-white/[0.03] border border-white/[0.06] rounded-bl-sm text-zinc-300"
                          )}>
                            {msg.content}
                          </div>
                          <span className="text-[8px] font-mono text-zinc-700 mt-1 px-1">{formatTime(msg.timestamp)}</span>
                        </div>
                        {msg.role === "user" && (
                          <div className="shrink-0 w-7 h-7 rounded-lg bg-zinc-800/80 border border-white/[0.06] flex items-center justify-center mt-0.5">
                            <User size={12} className="text-zinc-500" />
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
                      <div className="shrink-0 w-7 h-7 rounded-lg bg-gradient-to-br from-red-500/15 to-red-600/5 border border-red-500/15 flex items-center justify-center">
                        <Bot size={12} className="text-red-500" />
                      </div>
                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl rounded-bl-sm p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex gap-1">
                            {[0, 0.2, 0.4].map((d, i) => (
                              <motion.span
                                key={i}
                                animate={{ opacity: [0, 1, 0] }}
                                transition={{ repeat: Infinity, duration: 1.2, delay: d }}
                                className="w-1.5 h-1.5 rounded-full bg-red-500"
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-mono text-zinc-600 tracking-wider uppercase">Thinking</span>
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
          <div className="shrink-0 border-t border-white/[0.04] bg-[#07070a]/90 backdrop-blur-xl p-4 lg:px-8 lg:py-4 w-full max-w-full">
            <div className="w-full max-w-3xl mx-auto relative">
              <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
                <div className="flex-1 flex items-center gap-2.5 bg-white/[0.04] border border-white/[0.06] rounded-xl px-4 py-2.5 focus-within:border-white/[0.15] focus-within:bg-white/[0.06] transition-all">
                  <Terminal size={13} className="text-zinc-600 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onFocus={() => { if (input.startsWith("/")) setShowSuggestions(true); }}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    placeholder={hasChatted ? "Record, ask, or type / for commands..." : "Ask anything about your finances..."}
                    disabled={isLoading}
                    className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700 font-mono disabled:opacity-50"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowReceiptUpload(true)}
                      disabled={isLoading}
                      className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-zinc-600 hover:text-zinc-300 hover:border-white/[0.12] transition-all disabled:opacity-40"
                      title="Upload struk"
                    >
                      <Camera size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHelp(true)}
                      className="p-1.5 rounded-lg text-zinc-700 hover:text-zinc-500 transition-all"
                      title="Commands"
                    >
                      <Command size={14} />
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center transition-all active:scale-90 shadow-[0_0_20px_rgba(239,68,68,0.15)]"
                >
                  {isLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </form>

              {/* Command suggestions */}
              {showSuggestions && filteredCommands.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute bottom-full left-0 right-0 mb-2 bg-[#0c0c12] border border-white/[0.08] rounded-xl overflow-hidden shadow-2xl"
                >
                  <div className="px-3 py-2 border-b border-white/[0.04]">
                    <p className="text-[8px] font-mono text-zinc-600 uppercase tracking-wider">Commands</p>
                  </div>
                  {filteredCommands.map(c => (
                    <button
                      key={c.cmd}
                      type="button"
                      onMouseDown={() => handleCommandClick(c.example || c.cmd)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-white/[0.03] transition-colors text-left"
                    >
                      <c.icon size={12} className="text-zinc-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-mono text-zinc-300 truncate">{c.cmd}</p>
                        <p className="text-[9px] text-zinc-600">{c.desc}</p>
                      </div>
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
              className="w-full max-w-lg bg-[#0c0c12] border border-white/[0.08] rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.05]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-500/15 to-red-600/5 border border-red-500/15 flex items-center justify-center">
                    <Command size={13} className="text-red-500" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-zinc-200">Commands</h2>
                    <p className="text-[9px] font-mono text-zinc-600">Semua yang bisa Savage AI lakuin</p>
                  </div>
                </div>
                <button onClick={() => setShowHelp(false)} className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-zinc-500 hover:text-zinc-200 transition-colors">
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
                    onClick={() => handleCommandClick(c.example || c.cmd)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors text-left group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0 group-hover:border-white/[0.1] transition-colors">
                      <c.icon size={12} className="text-zinc-400" />
                    </div>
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

      <TransactionConfirmModal
        isOpen={showConfirmModal}
        onClose={() => { setShowConfirmModal(false); setPendingTransaction(null); }}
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
