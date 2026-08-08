'use client';

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronDown, Loader2, ArrowUpRight, ArrowDownRight, ArrowRightLeft, Wallet, Tag, Calendar } from "lucide-react";
import { cn, getLocalDateKey } from "@/lib/utils";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories";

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

interface TransactionConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction: PendingTransaction | null;
}

export function TransactionConfirmModal({
  isOpen, onClose, onSaved, transaction
}: TransactionConfirmModalProps) {
  const [wallets, setWallets] = useState<any[]>([]);
  const [customCategories, setCustomCategories] = useState<any[]>([]);

  const [type, setType] = useState<"expense" | "income" | "transfer">("expense");
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [selectedWalletId, setSelectedWalletId] = useState("");
  const [targetWalletId, setTargetWalletId] = useState("");
  const [date, setDate] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allExpenseCats = [...EXPENSE_CATEGORIES, ...customCategories.filter((c: any) => c.type === 'expense').map((c: any) => c.name)];
  const allIncomeCats = [...INCOME_CATEGORIES, ...customCategories.filter((c: any) => c.type === 'income').map((c: any) => c.name)];

  useEffect(() => {
    if (isOpen && transaction) {
      fetchWallets();
      fetchCategories();

      setType(transaction.type || "expense");
      setAmount(transaction.amount != null ? new Intl.NumberFormat("id-ID").format(transaction.amount) : "");
      setTitle(transaction.title || "");
      setCategory(transaction.category || "");
      setDate(transaction.date || getLocalDateKey());
      setReceiptUrl(transaction.receiptUrl || null);
    }
  }, [isOpen, transaction]);

  useEffect(() => {
    if (wallets.length > 0 && transaction) {
      if (transaction.walletId) {
        setSelectedWalletId(transaction.walletId);
      } else if (transaction.walletName && wallets.some(w => w.name.toLowerCase() === transaction.walletName.toLowerCase())) {
        const found = wallets.find(w => w.name.toLowerCase() === transaction.walletName.toLowerCase());
        if (found) setSelectedWalletId(found.id);
      }
      if (transaction.type === "transfer") {
        if (transaction.targetWalletId) {
          setTargetWalletId(transaction.targetWalletId);
        } else if (transaction.targetWalletName) {
          const targetName = transaction.targetWalletName;
          if (wallets.some(w => w.name.toLowerCase() === targetName.toLowerCase())) {
            const found = wallets.find(w => w.name.toLowerCase() === targetName.toLowerCase());
            if (found) setTargetWalletId(found.id);
          }
        }
      } else {
        setTargetWalletId("");
      }
    }
  }, [wallets, transaction]);

  const fetchWallets = async () => {
    try {
      const res = await fetch("/api/wallets", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWallets(data);
      }
    } catch {}
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      if (res.ok) setCustomCategories(await res.json());
    } catch {}
  };

  const handleConfirm = async () => {
    if (!amount || !title || !selectedWalletId) return;
    if (type === "transfer" && (!targetWalletId || targetWalletId === selectedWalletId)) {
      alert(type === "transfer" && !targetWalletId ? "Please select a target wallet!" : "Source and target wallets must be different!");
      return;
    }

    setIsSubmitting(true);
    const rawAmount = parseInt(amount.replace(/\./g, ""), 10) || parseInt(amount, 10);
    const safeDate = date && !isNaN(new Date(date).getTime()) ? date : getLocalDateKey();

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletId: selectedWalletId,
          targetWalletId: type === "transfer" ? targetWalletId : undefined,
          type,
          amount: rawAmount,
          title,
          category: type === "transfer" ? "Transfer" : category,
          date: safeDate,
          receiptUrl
        })
      });

      if (res.ok) {
        onSaved();
        onClose();
      } else {
        const data = await res.json();
        alert(data.message || "Failed to save!");
      }
    } catch {
      alert("Server error.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);

  const accentColor = type === "expense" ? "red" : type === "income" ? "emerald" : "blue";

  return (
    <AnimatePresence>
      {isOpen && transaction && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 350, damping: 30, mass: 0.8 }}
            className="fixed inset-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[90%] max-w-lg h-full md:h-auto md:max-h-[90vh] bg-[#07070a] border border-white/[0.06] md:rounded-[2rem] rounded-none p-0 z-[51] shadow-[0_30px_60px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            {/* Grid background */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] pointer-events-none" />

            {/* Accent glow */}
            <div className={cn(
              "absolute -top-20 -right-20 w-60 h-60 blur-[100px] rounded-full pointer-events-none transition-colors duration-500",
              accentColor === "red" ? "bg-red-500/10" : accentColor === "emerald" ? "bg-emerald-500/10" : "bg-blue-500/10"
            )} />
            <div className={cn(
              "absolute -bottom-20 -left-20 w-40 h-40 blur-[80px] rounded-full pointer-events-none transition-colors duration-500",
              accentColor === "red" ? "bg-red-500/5" : accentColor === "emerald" ? "bg-emerald-500/5" : "bg-blue-500/5"
            )} />

            {/* Header */}
            <div className="relative z-10 flex items-center justify-between px-6 pt-6 pb-4 border-b border-white/[0.04] bg-[#07070a]/80 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-serif tracking-[0.3em] text-white/80">SAKUIN</span>
                  <span className={cn("text-lg", accentColor === "red" ? "text-red-500" : accentColor === "emerald" ? "text-emerald-500" : "text-blue-500")}>.</span>
                </div>
                <div className="w-px h-6 bg-white/[0.06]" />
                <span className="text-xl font-black tracking-tight text-white">
                  {type === "expense" ? "EXPENSE" : type === "income" ? "INCOME" : "TRANSFER"}
                </span>
                <span className={cn(
                  "text-[10px] font-bold px-1.5 py-0.5 rounded tracking-[0.2em]",
                  accentColor === "red" ? "text-red-500 bg-red-500/10" : accentColor === "emerald" ? "text-emerald-500 bg-emerald-500/10" : "text-blue-500 bg-blue-500/10"
                )}>
                  NEW
                </span>
              </div>
              <button onClick={onClose} className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-zinc-500 hover:text-white hover:bg-white/[0.06] hover:border-white/[0.1] transition-all">
                <X size={14} />
              </button>
            </div>

            {/* Content */}
            <div className="relative z-10 flex flex-col gap-5 px-6 py-5 overflow-y-auto max-h-[calc(100vh-8rem)] md:max-h-[calc(90vh-10rem)] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {/* Type toggle */}
              <div className="flex p-0.5 bg-white/[0.03] border border-white/[0.06] rounded-xl relative">
                {(["expense", "income", "transfer"] as const).map(t => {
                  const isActive = type === t;
                  return (
                    <button key={t} type="button" onClick={() => setType(t)}
                      className="flex-1 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] rounded-[10px] flex items-center justify-center gap-2 relative"
                    >
                      {isActive && (
                        <motion.div layoutId="confirm-type" transition={{ type: "spring", stiffness: 400, damping: 35 }}
                          className={cn(
                            "absolute inset-0 rounded-[10px] border",
                            t === "expense" ? "bg-red-500/10 border-red-500/20"
                            : t === "income" ? "bg-emerald-500/10 border-emerald-500/20"
                            : "bg-blue-500/10 border-blue-500/20"
                          )}
                        />
                      )}
                      <span className={cn("relative z-10 flex items-center gap-1.5 transition-colors",
                        isActive ? (t === "expense" ? "text-red-400" : t === "income" ? "text-emerald-400" : "text-blue-400") : "text-zinc-500"
                      )}>
                        {t === "expense" ? <ArrowUpRight size={12} /> : t === "income" ? <ArrowDownRight size={12} /> : <ArrowRightLeft size={12} />}
                        {t === "expense" ? "Expense" : t === "income" ? "Income" : "Transfer"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Amount */}
              <div className="flex flex-col gap-1.5 border-b border-white/[0.04] pb-4 focus-within:border-white/[0.12] transition-colors">
                <label className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">Amount (Rp)</label>
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "text-2xl font-mono font-black tracking-tight transition-colors",
                    type === "expense" ? "text-red-500" : type === "income" ? "text-emerald-500" : "text-blue-500"
                  )}>Rp</span>
                  <input type="text" required inputMode="numeric" value={amount}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, "");
                      if (!raw) { setAmount(""); return; }
                      setAmount(new Intl.NumberFormat("id-ID").format(Number(raw)));
                    }}
                    className="w-full bg-transparent text-3xl font-mono font-black tracking-tight text-white outline-none placeholder:text-zinc-800"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Title */}
              <div className="flex flex-col gap-1.5 border-b border-white/[0.04] pb-4 focus-within:border-white/[0.12] transition-colors">
                <label className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">Title</label>
                <div className="flex items-center gap-3">
                  <Tag size={14} className="text-zinc-600 shrink-0" />
                  <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700"
                    placeholder={type === "transfer" ? "e.g. Bayar SPaylater" : "e.g. Nasi Goreng Tek-Tek"}
                  />
                </div>
              </div>

              {/* Category */}
              {type !== "transfer" && (
                <div className="flex flex-col gap-2 border-b border-white/[0.04] pb-4">
                  <label className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">Category</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(type === "expense" ? allExpenseCats : allIncomeCats).map(cat => (
                      <button key={cat} type="button" onClick={() => setCategory(cat)}
                        className={cn("px-3 py-1.5 text-[9px] uppercase tracking-[0.15em] font-bold rounded-lg border transition-all",
                          category === cat
                            ? "bg-white/[0.08] border-white/20 text-white"
                            : "bg-white/[0.02] border-white/[0.06] text-zinc-500 hover:text-zinc-300 hover:border-white/[0.1]"
                        )}>
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Wallet */}
              <div className={cn("flex flex-col gap-1.5", type === "transfer" && "border-b border-white/[0.04] pb-4")}>
                <label className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">{type === "transfer" ? "Source Wallet" : "Wallet"}</label>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <Wallet size={14} className="text-zinc-600 shrink-0" />
                  <select required value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)}
                    className="w-full bg-transparent text-sm text-white focus:outline-none appearance-none cursor-pointer"
                  >
                    <option value="" disabled className="bg-[#07070a] text-zinc-500">Select Wallet...</option>
                    {wallets.map(w => <option key={w.id} value={w.id} className="bg-[#07070a]">{w.name} — Rp {w.balance.toLocaleString("id-ID")}</option>)}
                  </select>
                  <ChevronDown size={14} className="text-zinc-600 shrink-0 pointer-events-none" />
                </div>
              </div>

              {/* Target wallet (transfer) */}
              {type === "transfer" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">Target Wallet</label>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <ArrowRightLeft size={14} className="text-zinc-600 shrink-0" />
                    <select required value={targetWalletId} onChange={(e) => setTargetWalletId(e.target.value)}
                      className="w-full bg-transparent text-sm text-white focus:outline-none appearance-none cursor-pointer"
                    >
                      <option value="" disabled className="bg-[#07070a] text-zinc-500">Target Wallet...</option>
                      {wallets.filter(w => w.id !== selectedWalletId).map(w => <option key={w.id} value={w.id} className="bg-[#07070a]">{w.name} — Rp {w.balance.toLocaleString("id-ID")}</option>)}
                    </select>
                    <ChevronDown size={14} className="text-zinc-600 shrink-0 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Date */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">Date</label>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <Calendar size={14} className="text-zinc-600 shrink-0" />
                  <input type="date" required value={date} onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="relative z-10 flex items-center gap-2 px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-white/[0.04] bg-[#07070a]/90 backdrop-blur-xl">
              <button onClick={onClose}
                className="flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 bg-white/[0.03] border border-white/[0.06] hover:text-white hover:bg-white/[0.06] active:scale-[0.98] transition-all"
              >
                Cancel
              </button>
              <button onClick={handleConfirm} disabled={isSubmitting || !selectedWalletId || !amount || !title || (type === "transfer" && !targetWalletId)}
                className={cn(
                  "flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] text-black transition-all shadow-xl active:scale-[0.98]",
                  isSubmitting && "opacity-50 cursor-not-allowed",
                  type === "expense"
                    ? "bg-gradient-to-r from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 disabled:from-red-500/50 disabled:to-red-600/50"
                    : type === "income"
                      ? "bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 disabled:from-emerald-500/50 disabled:to-emerald-600/50"
                      : "bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 disabled:from-blue-500/50 disabled:to-blue-600/50"
                )}
              >
                {isSubmitting ? <Loader2 className="animate-spin mx-auto" size={14} /> : "Confirm"}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
