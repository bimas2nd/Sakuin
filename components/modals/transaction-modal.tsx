'use client';

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Tag, Calendar, Wallet as WalletIcon, ArrowUpRight, ArrowDownRight, ArrowRightLeft, ChevronDown, Plus, Loader2, Briefcase, Activity, AlertTriangle, Edit2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const EXPENSE_CATEGORIES = [
  "F&B (Eats/Coffee)", "Entertainment (Games/Streaming)",
  "Sports (Futsal/Gym)", "Transportation (Gas/Train/Ride)",
  "Essentials (Rent/Groceries)", "Fashion (Clothes/Skincare)", "Other"
];

const INCOME_CATEGORIES = [
  "Salary (Teaching/Work)", "Freelance Project (Web/IT)",
  "Allowance / Parents", "Bonus / Other"
];

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingTx?: any | null;
  deleteTxId?: string | null;
  transactions?: any[];
  onDeleteRequest?: (id: string) => void;
  onDeleteConfirm?: (id: string) => Promise<void>;
  onDeleteCancel?: () => void;
  isDeleting?: boolean;
  selectedTx?: any | null;
  onSelectedTxChange?: (tx: any | null) => void;
  onEditFromSheet?: (tx: any) => void;
}

export function TransactionModal({
  isOpen, onClose, onSaved, editingTx = null,
  deleteTxId = null, transactions = [], onDeleteRequest, onDeleteConfirm, onDeleteCancel, isDeleting = false,
  selectedTx = null, onSelectedTxChange, onEditFromSheet
}: TransactionModalProps) {
  const [wallets, setWallets] = useState<any[]>([]);
  const [customCategories, setCustomCategories] = useState<{ id: string, name: string, type: string }[]>([]);

  const [txType, setTxType] = useState<"expense" | "income" | "transfer">("expense");
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedWalletId, setSelectedWalletId] = useState("");
  const [targetWalletId, setTargetWalletId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const allExpenseCats = [...EXPENSE_CATEGORIES, ...customCategories.filter(c => c.type === 'expense').map(c => c.name)];
  const allIncomeCats = [...INCOME_CATEGORIES, ...customCategories.filter(c => c.type === 'income').map(c => c.name)];

  useEffect(() => {
    if (isOpen) {
      fetchWallets();
      fetchCategories();
      if (editingTx) {
        setTxType(editingTx.type);
        setAmount(new Intl.NumberFormat("id-ID").format(editingTx.amount));
        setTitle(editingTx.title);
        setCategory(editingTx.category);
        setSelectedWalletId(editingTx.walletId);
        setTargetWalletId(editingTx.targetWalletId || "");
        setDate(new Date(editingTx.date).toISOString().split('T')[0]);
      } else {
        setTxType("expense");
        setAmount("");
        setTitle("");
        setCategory(EXPENSE_CATEGORIES[0]);
        setDate(new Date().toISOString().split('T')[0]);
        setTargetWalletId("");
      }
      setIsAddingCategory(false);
      setNewCategoryName("");
    }
  }, [isOpen, editingTx?.id]);

  const fetchWallets = async () => {
    try {
      const res = await fetch("/api/wallets", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWallets(data);
        if (!editingTx && data.length > 0) setSelectedWalletId(data[0].id);
      }
    } catch (error) { console.error(error); }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      if (res.ok) setCustomCategories(await res.json());
    } catch (error) { console.error(error); }
  };

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type: txType === 'expense' ? 'expense' : 'income' })
      });
      if (res.ok) {
        const cat = await res.json();
        setCustomCategories(prev => [...prev, cat]);
        setNewCategoryName("");
        setIsAddingCategory(false);
      }
    } catch (error) { console.error(error); }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      const res = await fetch(`/api/categories?id=${id}`, { method: "DELETE" });
      if (res.ok) setCustomCategories(prev => prev.filter(c => c.id !== id));
    } catch (error) { console.error(error); }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, "");
    if (!rawValue) { setAmount(""); return; }
    setAmount(new Intl.NumberFormat("id-ID").format(Number(rawValue)));
  };

  const handleTypeChange = (type: "expense" | "income" | "transfer") => {
    setTxType(type);
    setTargetWalletId("");
    if (type === "expense") setCategory(EXPENSE_CATEGORIES[0]);
    if (type === "income") setCategory(INCOME_CATEGORIES[0]);
    if (type === "transfer") setCategory("Transfer");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !title || !selectedWalletId) return alert("Please fill in all fields!");
    if (txType === 'transfer' && !targetWalletId) return alert("Please select a target wallet!");
    if (txType === 'transfer' && selectedWalletId === targetWalletId) return alert("Source and target wallets must be different!");

    setIsSubmitting(true);
    const rawAmount = parseInt(amount.replace(/\./g, ""), 10);
    const method = editingTx ? "PUT" : "POST";
    const url = editingTx ? `/api/transactions/${editingTx.id}` : "/api/transactions";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletId: selectedWalletId, targetWalletId: txType === 'transfer' ? targetWalletId : undefined,
          type: txType, amount: rawAmount, title, category, date
        })
      });
      if (res.ok) { onSaved(); onClose(); }
      else { alert("Failed to save!"); }
    } catch (error) { alert("Server error."); } finally { setIsSubmitting(false); }
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);

  const getTxIcon = (type: string) => type === 'income' ? <Briefcase size={16} /> : type === 'transfer' ? <ArrowRightLeft size={16} /> : <Activity size={16} />;

  return (
    <>
      {/* --- FORM MODAL --- */}
      <AnimatePresence>
        {isOpen && (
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
              className="fixed inset-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[90%] max-w-lg h-full md:h-auto md:max-h-[90vh] bg-[#0a0a0a] border border-zinc-800 md:rounded-[2rem] rounded-none p-6 md:p-8 z-[51] shadow-[0_30px_60px_rgba(0,0,0,0.8)] overflow-hidden"
            >
              <div className={cn(
                "absolute -top-20 -right-20 w-40 h-40 blur-[60px] rounded-full pointer-events-none transition-colors duration-500 -z-10",
                txType === 'expense' ? "bg-red-500/15" : txType === 'income' ? "bg-emerald-500/15" : "bg-blue-500/15"
              )} />

              <div className="flex items-center justify-between mb-6 relative z-10">
                <div className="flex flex-col">
                  <h2 className="text-xl md:text-2xl font-serif text-white tracking-tight">
                    {editingTx ? "Edit Transaction" : "New Transaction"}
                  </h2>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">
                    {editingTx ? "Update your record" : "Record your transaction"}
                  </span>
                </div>
                <button onClick={onClose} className="p-2 bg-zinc-900 border border-white/5 rounded-full text-zinc-500 hover:text-white transition-colors">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 relative z-10 overflow-y-auto max-h-[calc(100vh-8rem)] md:max-h-[calc(90vh-10rem)] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">

                <div className="flex p-1 bg-zinc-900/60 border border-white/5 rounded-full relative">
                  {(["expense", "income", "transfer"] as const).map(t => (
                    <button key={t} type="button" onClick={() => handleTypeChange(t)}
                      className="flex-1 py-3 text-[11px] font-bold uppercase tracking-widest rounded-full flex items-center justify-center gap-2 relative"
                    >
                      {txType === t && (
                        <motion.div layoutId="tm-type" transition={{ type: "spring", stiffness: 400, damping: 35 }}
                          className={cn("absolute inset-0 rounded-full border",
                            t === 'expense' ? "bg-red-500/10 border-red-500/20" :
                            t === 'income' ? "bg-emerald-500/10 border-emerald-500/20" :
                            "bg-blue-500/10 border-blue-500/20"
                          )}
                        />
                      )}
                      <span className={cn("relative z-10 flex items-center gap-2 transition-colors",
                        txType === t ? (t === 'expense' ? "text-red-400" : t === 'income' ? "text-emerald-400" : "text-blue-400") : "text-zinc-500 hover:text-zinc-300"
                      )}>
                        {t === 'expense' ? <ArrowUpRight size={14} /> : t === 'income' ? <ArrowDownRight size={14} /> : <ArrowRightLeft size={14} />}
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors mt-2">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Amount (Rp)</label>
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-serif text-zinc-400">Rp</span>
                    <input type="text" required placeholder="50,000" inputMode="numeric" value={amount} onChange={handleAmountChange}
                      className="w-full bg-transparent text-2xl font-mono text-white outline-none placeholder:text-zinc-800" />
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Transaction Name</label>
                  <div className="flex items-center gap-3">
                    <Tag size={16} className="text-zinc-600 shrink-0" />
                    <input type="text" required placeholder={txType === 'transfer' ? "Transfer Salary..." : "Buy Coffee..."} value={title} onChange={(e) => setTitle(e.target.value)}
                      className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700" />
                  </div>
                </div>

                {txType !== 'transfer' && (
                  <div className="flex flex-col gap-3 pt-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Category</label>
                    <div className="flex flex-wrap gap-2 items-center">
                      {(txType === "expense" ? allExpenseCats : allIncomeCats).map(cat => {
                        const isCustom = customCategories.some(c => c.name === cat && c.type === txType);
                        const catObj = customCategories.find(c => c.name === cat && c.type === txType);
                        return (
                          <div key={cat} className="relative group">
                            <button type="button" onClick={() => setCategory(cat)}
                              className={cn("px-3 md:px-4 py-2 text-[9px] md:text-[10px] uppercase tracking-widest font-bold rounded-xl border transition-all overflow-hidden whitespace-nowrap",
                                category === cat ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]" : "bg-[#050505] text-zinc-500 border-zinc-800 hover:border-zinc-600"
                              )}>
                              {cat}
                            </button>
                            {isCustom && (
                              <button type="button" onClick={() => handleDeleteCategory(catObj!.id)}
                                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 border border-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <X size={8} className="text-white" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {isAddingCategory ? (
                        <div className="flex items-center gap-1">
                          <input type="text" autoFocus value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAddCategory(); if (e.key === 'Escape') { setIsAddingCategory(false); setNewCategoryName(""); } }}
                            onBlur={() => { if (!newCategoryName.trim()) { setIsAddingCategory(false); } }}
                            placeholder="Category name..."
                            className="w-32 px-3 py-2 text-[10px] uppercase tracking-widest font-bold rounded-xl border border-zinc-600 bg-[#050505] text-white outline-none placeholder:text-zinc-700"
                          />
                          <button type="button" onClick={handleAddCategory}
                            className="p-2 rounded-full bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors">
                            <Plus size={12} />
                          </button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => { setIsAddingCategory(true); setNewCategoryName(""); }}
                          className="px-3 py-2 text-[10px] uppercase tracking-widest font-bold rounded-xl border border-dashed border-zinc-700 text-zinc-500 hover:text-zinc-300 hover:border-zinc-500 transition-all bg-transparent">
                          + Add
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className={cn("grid gap-6 pt-2", txType === 'transfer' ? "grid-cols-2" : "grid-cols-1")}>
                  <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 min-w-0 overflow-hidden">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{txType === 'transfer' ? "Source Wallet" : "Wallet"}</label>
                    <div className="flex items-center gap-3 relative">
                      <WalletIcon size={16} className={txType === 'transfer' ? "text-red-400" : "text-zinc-600"} />
                      <select required value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="w-full bg-transparent text-sm text-white focus:outline-none appearance-none cursor-pointer">
                        <option value="" disabled className="bg-black text-zinc-500">Select Wallet...</option>
                        {wallets.map(w => <option key={w.id} value={w.id} className="bg-black">{w.name}</option>)}
                      </select>
                      <ChevronDown size={14} className="text-zinc-500 absolute right-0 pointer-events-none" />
                    </div>
                  </div>

                  <AnimatePresence>
                    {txType === 'transfer' && (
                      <motion.div initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }}
                        className="flex flex-col gap-2 border-b border-zinc-800 pb-2 min-w-0 overflow-hidden">
                        <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Target Wallet</label>
                        <div className="flex items-center gap-3 relative">
                          <ArrowDownRight size={16} className="text-blue-400" />
                          <select required value={targetWalletId} onChange={(e) => setTargetWalletId(e.target.value)}
                            className="w-full bg-transparent text-sm text-white focus:outline-none appearance-none cursor-pointer">
                            <option value="" disabled className="bg-black text-zinc-500">Select Target...</option>
                            {wallets.map(w => <option key={w.id} value={w.id} className="bg-black" disabled={w.id === selectedWalletId}>{w.name}</option>)}
                          </select>
                          <ChevronDown size={14} className="text-zinc-500 absolute right-0 pointer-events-none" />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                  <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 justify-center">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Date</label>
                    <div className="flex items-center gap-2">
                      <Calendar size={16} className="text-zinc-600" />
                      <input type="date" required value={date} onChange={(e) => setDate(e.target.value)}
                        className="w-full bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer" />
                    </div>
                  </div>
                  <button type="submit" disabled={isSubmitting || wallets.length === 0}
                    className={cn("w-full py-4 rounded-full text-black text-xs font-bold uppercase tracking-widest transition-all shadow-xl active:scale-95 overflow-hidden whitespace-nowrap",
                      txType === 'expense' ? "bg-white hover:bg-zinc-200" : txType === 'income' ? "bg-emerald-400 hover:bg-emerald-300" : "bg-blue-400 hover:bg-blue-300",
                      (isSubmitting || wallets.length === 0) && "opacity-50 cursor-not-allowed"
                    )}>
                    {wallets.length === 0 ? "Create a Wallet First!" : isSubmitting ? <Loader2 className="animate-spin mx-auto" size={16} /> : editingTx ? "Update Record" : "Save Record"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* --- DELETE CONFIRMATION MODAL --- */}
      <AnimatePresence>
        {deleteTxId && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => !isDeleting && onDeleteCancel?.()}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 30 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-[#0a0a0a] border border-red-500/10 rounded-[2rem] p-6 z-[61] shadow-[0_30px_60px_rgba(0,0,0,0.8),0_0_60px_rgba(239,68,68,0.08)] overflow-visible"
            >
              <div className="absolute -top-20 -right-20 w-40 h-40 blur-[60px] rounded-full pointer-events-none bg-red-500/10 -z-10" />

              <div className="flex flex-col items-center text-center mb-5">
                <motion.div
                  initial={{ scale: 0 }} animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, delay: 0.1 }}
                  className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mb-4 border border-red-500/20"
                >
                  <AlertTriangle className="text-red-500" size={24} />
                </motion.div>
                <h3 className="text-xl font-serif text-white mb-1">Delete Record?</h3>
                <p className="text-xs text-zinc-500 font-light leading-relaxed px-2 max-w-[260px]">
                  This will permanently delete this record and recalculate your wallet balance.
                </p>
              </div>

              {(() => {
                const tx = transactions.find((t: any) => t.id === deleteTxId);
                if (!tx) return null;
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="bg-zinc-900/50 border border-white/5 rounded-2xl p-4 mb-5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-zinc-200 font-medium truncate pr-2">{tx.title}</span>
                      <span className={cn("text-sm font-mono shrink-0", tx.type === 'income' ? "text-emerald-400" : "text-red-400")}>
                        {tx.type === 'income' ? "+" : "-"} {formatRupiah(tx.amount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                      <span>{tx.category}</span>
                      <span className="text-zinc-700">|</span>
                      <span>{new Date(tx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
                      <span className="text-zinc-700">|</span>
                      <span>{tx.wallet?.name || 'Wallet'}</span>
                    </div>
                  </motion.div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => onDeleteCancel?.()} disabled={isDeleting}
                  className="py-3.5 rounded-full text-xs font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 hover:bg-zinc-800 hover:text-white transition-all border border-white/5 disabled:opacity-50 active:scale-95">
                  Cancel
                </button>
                <button onClick={() => onDeleteConfirm?.(deleteTxId)} disabled={isDeleting}
                  className="py-3.5 rounded-full text-xs font-bold uppercase tracking-widest text-white bg-red-500 hover:bg-red-600 transition-all shadow-[0_0_15px_rgba(239,68,68,0.3)] disabled:opacity-50 flex items-center justify-center gap-2 active:scale-95">
                  {isDeleting ? <Loader2 className="animate-spin" size={14} /> : "Yes, Delete"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* --- MOBILE ACTION SHEET --- */}
      <AnimatePresence>
        {selectedTx && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => onSelectedTxChange?.(null)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[70]"
            />
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-[71] md:hidden"
            >
              <div className="bg-[#0a0a0a] border-t border-white/10 rounded-t-3xl p-6 pb-10">
                <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto mb-6" />

                <div className="flex items-center gap-4 mb-6 pb-5 border-b border-white/5">
                  <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0", selectedTx.type === 'income' ? "bg-emerald-500/10 text-emerald-400" : selectedTx.type === 'transfer' ? "bg-blue-500/10 text-blue-400" : "bg-red-500/10 text-red-400")}>
                    {getTxIcon(selectedTx.type)}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-medium text-white truncate">{selectedTx.title}</span>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {new Date(selectedTx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} • {selectedTx.wallet?.name || 'Wallet'}
                    </span>
                  </div>
                  <span className={cn("text-base font-mono shrink-0", selectedTx.type === 'income' ? "text-emerald-400" : selectedTx.type === 'transfer' ? "text-blue-400" : "text-zinc-300")}>
                    {selectedTx.type === 'income' ? "+" : selectedTx.type === 'transfer' ? "" : "-"} {formatRupiah(selectedTx.amount)}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => { onSelectedTxChange?.(null); onEditFromSheet?.(selectedTx); }}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-zinc-900/50 border border-white/5 text-white hover:bg-zinc-900 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center">
                      <Edit2 size={16} className="text-zinc-400" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-sm font-medium">Edit Transaction</span>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Modify this record</span>
                    </div>
                  </button>

                  <button
                    onClick={() => { onSelectedTxChange?.(null); onDeleteRequest?.(selectedTx.id); }}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-red-500/5 border border-red-500/10 text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
                      <Trash2 size={16} className="text-red-400" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-sm font-medium">Delete Transaction</span>
                      <span className="text-[10px] font-mono text-red-400/50 uppercase tracking-widest">Permanently remove</span>
                    </div>
                  </button>
                </div>

                <button onClick={() => onSelectedTxChange?.(null)}
                  className="w-full mt-4 py-3.5 rounded-full text-xs font-bold uppercase tracking-widest text-zinc-500 bg-zinc-900 border border-white/5 hover:text-white hover:bg-zinc-800 transition-all active:scale-[0.98]">
                  Cancel
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
