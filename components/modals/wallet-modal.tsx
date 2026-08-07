'use client';

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Tag, Calendar, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_WALLET_TYPES = ['Tunai', 'Bank', 'e-Wallet', 'Paylater', 'Kartu Kredit'];
const DEBT_TYPES = ['Paylater', 'Kartu Kredit'];

const DEFAULT_WALLET_CATEGORIES = [
  "Tabungan", "Gaji", "Harian", "Investasi", "Darurat", "Bisnis", "Pribadi"
];

interface WalletData {
  id: string;
  name: string;
  type: string;
  category?: string | null;
  balance: number;
  limit?: number | null;
  dueDate?: string;
}

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingWallet?: WalletData | null;
}

export function WalletModal({ isOpen, onClose, onSaved, editingWallet }: WalletModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [type, setType] = useState("Bank");
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState("");

  const [customTypes, setCustomTypes] = useState<{ id: string; name: string; type: string }[]>([]);
  const [customCategories, setCustomCategories] = useState<{ id: string; name: string; type: string }[]>([]);

  const [isAddingType, setIsAddingType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const allTypes = [...DEFAULT_WALLET_TYPES, ...customTypes.filter(c => c.type === 'wallet-type').map(c => c.name)];
  const allCategories = [...DEFAULT_WALLET_CATEGORIES, ...customCategories.filter(c => c.type === 'wallet').map(c => c.name)];

  const isEditing = !!editingWallet;
  const isDebt = DEBT_TYPES.includes(type);

  useEffect(() => {
    if (isOpen) {
      if (editingWallet) {
        setType(editingWallet.type);
        setName(editingWallet.name);
        setDueDate(editingWallet.dueDate || "");
        setCategory(editingWallet.category || "");
        const eIsDebt = DEBT_TYPES.includes(editingWallet.type);
        const nominal = eIsDebt ? (editingWallet.limit || 0) : editingWallet.balance;
        setBalance(nominal > 0 ? new Intl.NumberFormat("id-ID").format(nominal) : "");
      } else {
        setType("Bank");
        setName("");
        setBalance("");
        setDueDate("");
        setCategory("");
      }
      setIsAddingType(false);
      setNewTypeName("");
      setIsAddingCategory(false);
      setNewCategoryName("");
      fetchCustomData();
    }
  }, [isOpen, editingWallet]);

  const fetchCustomData = async () => {
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCustomTypes(data);
        setCustomCategories(data);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const handleAddType = async () => {
    const typeName = newTypeName.trim();
    if (!typeName) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: typeName, type: "wallet-type" })
      });
      if (res.ok) {
        const cat = await res.json();
        setCustomTypes(prev => [...prev, cat]);
        setType(typeName);
        setNewTypeName("");
        setIsAddingType(false);
      } else {
        const err = await res.json();
        alert(err.message);
      }
    } catch (error) {
      console.error("Failed to add type:", error);
    }
  };

  const handleDeleteType = async (id: string) => {
    try {
      const res = await fetch(`/api/categories?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setCustomTypes(prev => prev.filter(c => c.id !== id));
      }
    } catch (error) {
      console.error("Failed to delete type:", error);
    }
  };

  const handleAddCategory = async () => {
    const catName = newCategoryName.trim();
    if (!catName) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName, type: "wallet" })
      });
      if (res.ok) {
        const cat = await res.json();
        setCustomCategories(prev => [...prev, cat]);
        setCategory(catName);
        setNewCategoryName("");
        setIsAddingCategory(false);
      } else {
        const err = await res.json();
        alert(err.message);
      }
    } catch (error) {
      console.error("Failed to add category:", error);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      const res = await fetch(`/api/categories?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setCustomCategories(prev => prev.filter(c => c.id !== id));
      }
    } catch (error) {
      console.error("Failed to delete category:", error);
    }
  };

  const handleBalanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, "");
    if (!value) { setBalance(""); return; }
    setBalance(new Intl.NumberFormat("id-ID").format(Number(value)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const inputVal = parseFloat(balance.replace(/\./g, ""));

    const payload = {
      name,
      type,
      category: category || null,
      balance: isDebt ? 0 : (inputVal || 0),
      limit: isDebt ? (inputVal || 0) : null,
      dueDate: dueDate || undefined
    };

    try {
      const url = isEditing ? `/api/wallets/${editingWallet!.id}` : '/api/wallets';
      const method = isEditing ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        onSaved();
        onClose();
      } else {
        const err = await res.json().catch(() => null);
        alert(err?.message || "Gagal menyimpan dompet. Coba lagi.");
      }
    } catch (error) {
      console.error("Failed to save wallet:", error);
      alert("Gagal menyimpan dompet. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose} className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 350, damping: 30, mass: 0.8 }}
            className="fixed inset-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[90%] max-w-lg h-[100dvh] md:h-auto md:max-h-[90vh] bg-[#0a0a0a] border border-zinc-800 md:rounded-3xl p-6 md:p-8 z-[101] overflow-y-auto md:overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="text-xl md:text-2xl font-serif text-white tracking-tight">{isEditing ? "Edit Wallet" : "New Wallet"}</h3>
                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">
                  {isEditing ? "Update your wallet details" : "Add a new account to track"}
                </p>
              </div>
              <button onClick={onClose} className="p-2 rounded-full text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors">
                <X size={18} />
              </button>
            </div>

            <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">

              {/* TYPE SELECTOR + ADD TYPE */}
              <div className="flex flex-col gap-3">
                <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Type</label>
                <div className="flex flex-wrap gap-2 items-center">
                  {allTypes.map(wt => {
                    const isActive = type === wt;
                    const isCustomType = customTypes.some(c => c.name === wt && c.type === 'wallet-type');
                    const typeObj = customTypes.find(c => c.name === wt && c.type === 'wallet-type');
                    return (
                      <div key={wt} className="relative group">
                        <button
                          type="button"
                          onClick={() => { setType(wt); setDueDate(""); }}
                          className={cn(
                            "relative px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold rounded-xl border transition-colors duration-200",
                            isActive ? "text-black border-transparent" : "bg-transparent text-zinc-500 border-zinc-800 hover:border-zinc-600 hover:text-zinc-300"
                          )}
                        >
                          {isActive && (
                            <motion.div
                              layoutId="wm-type-active"
                              className="absolute inset-0 bg-white rounded-xl"
                              transition={{ type: "spring", stiffness: 400, damping: 30 }}
                            />
                          )}
                          <span className="relative z-10">{wt}</span>
                        </button>
                        {isCustomType && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteType(typeObj!.id); }}
                            className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 border border-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                            <X size={8} className="text-white" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {isAddingType ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text" autoFocus value={newTypeName}
                        onChange={(e) => setNewTypeName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddType(); } if (e.key === 'Escape') { setIsAddingType(false); setNewTypeName(""); } }}
                        onBlur={() => { if (!newTypeName.trim()) { setIsAddingType(false); setNewTypeName(""); } }}
                        placeholder="Type name..."
                        className="w-28 px-3 py-2.5 text-[10px] uppercase tracking-widest font-bold rounded-xl border border-zinc-600 bg-[#050505] text-white outline-none placeholder:text-zinc-700"
                      />
                      <button type="button" onClick={handleAddType}
                        className="p-2 rounded-full bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors">
                        <Plus size={12} />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setIsAddingType(true); setNewTypeName(""); }}
                      className="px-3 py-2.5 text-[10px] uppercase tracking-widest font-bold rounded-xl border border-dashed border-zinc-700 text-zinc-500 hover:text-zinc-300 hover:border-zinc-500 transition-all bg-transparent whitespace-nowrap">
                      + Add Type
                    </button>
                  )}
                </div>
              </div>

              {/* NICKNAME */}
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Nickname</label>
                <div className="relative flex items-center bg-[#050505] border border-zinc-800 rounded-xl focus-within:border-zinc-500 transition-colors">
                  <div className="pl-4"><Tag size={15} className="text-zinc-600" /></div>
                  <input
                    type="text" required placeholder="e.g. Seabank Salary"
                    value={name} onChange={(e) => setName(e.target.value)}
                    className="w-full bg-transparent px-3 py-3.5 text-sm text-white placeholder:text-zinc-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* BALANCE / LIMIT */}
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                  {isDebt ? "Credit Limit" : "Balance"}
                </label>
                <div className="relative flex items-center bg-[#050505] border border-zinc-800 rounded-xl focus-within:border-zinc-500 transition-colors">
                  <span className="pl-4 text-zinc-500 text-sm font-medium">Rp</span>
                  <input
                    type="text" required placeholder="0" inputMode="numeric"
                    value={balance} onChange={handleBalanceChange}
                    className="w-full bg-transparent px-3 py-3.5 text-sm text-white placeholder:text-zinc-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* CATEGORY + ADD CATEGORY */}
              <div className="flex flex-col gap-3">
                <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Category</label>
                <div className="flex flex-wrap gap-2 items-center">
                  {allCategories.map(cat => {
                    const isCustom = customCategories.some(c => c.name === cat && c.type === 'wallet');
                    const catObj = customCategories.find(c => c.name === cat && c.type === 'wallet');
                    return (
                      <div key={cat} className="relative group">
                        <button type="button" onClick={() => setCategory(category === cat ? "" : cat)}
                          className={cn("px-3 py-2 text-[10px] uppercase tracking-widest font-bold rounded-xl border transition-all overflow-hidden whitespace-nowrap",
                            category === cat ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]" : "bg-[#050505] text-zinc-500 border-zinc-800 hover:border-zinc-600"
                          )}>
                          {cat}
                        </button>
                        {isCustom && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteCategory(catObj!.id); }}
                            className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 border border-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <X size={8} className="text-white" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {isAddingCategory ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text" autoFocus value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCategory(); } if (e.key === 'Escape') { setIsAddingCategory(false); setNewCategoryName(""); } }}
                        onBlur={() => { if (!newCategoryName.trim()) { setIsAddingCategory(false); setNewCategoryName(""); } }}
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
                      className="px-3 py-2 text-[10px] uppercase tracking-widest font-bold rounded-xl border border-dashed border-zinc-700 text-zinc-500 hover:text-zinc-300 hover:border-zinc-500 transition-all bg-transparent whitespace-nowrap">
                      + Add
                    </button>
                  )}
                </div>
              </div>

              {/* DUE DATE — animated in/out for debt types */}
              <motion.div
                animate={{
                  opacity: isDebt ? 1 : 0,
                  height: isDebt ? 'auto' : 0,
                }}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                className="overflow-hidden origin-top"
              >
                <div className="flex flex-col gap-2 pt-1">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-red-400">Due Date</label>
                  <div className="relative flex items-center bg-[#050505] border border-red-500/20 rounded-xl focus-within:border-red-500/40 transition-colors">
                    <div className="pl-4"><Calendar size={14} className="text-red-400/60" /></div>
                    <input
                      type="number" min="1" max="31" required={isDebt} placeholder="Day of month (1-31)"
                      value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                      className="w-full bg-transparent px-3 py-3.5 text-sm text-white placeholder:text-zinc-700 focus:outline-none"
                    />
                  </div>
                </div>
              </motion.div>

              {/* SUBMIT */}
              <button
                disabled={isSubmitting}
                className="w-full mt-2 py-3.5 rounded-xl bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
              >
                {isSubmitting ? <Loader2 className="animate-spin mx-auto" size={16} /> : (isEditing ? "Update Wallet" : "Save Wallet")}
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
