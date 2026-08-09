'use client';

import React, { useState, useEffect } from "react";
import { Sidebar } from "@/components/ui/sidebar";
import { WalletModal } from "@/components/modals/wallet-modal";
import { TransactionModal } from "@/components/modals/transaction-modal";
import { useDataUpdated } from "@/components/quick-add-provider";
import { Plus, Trash2, Landmark, CreditCard, Calendar, X, Loader2, Edit3, Tag, AlertTriangle, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

type WalletType = 'Bank' | 'e-Wallet' | 'Paylater' | 'Kartu Kredit' | 'Tunai';

interface WalletData {
  id: string;
  name: string;
  type: WalletType;
  category?: string | null;
  balance: number;
  limit?: number | null;
  dueDate?: string;
}

export default function WalletPage() {
  const [wallets, setWallets] = useState<WalletData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletData | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/wallets', { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWallets(data);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useDataUpdated(fetchData);

  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/wallets/${deleteConfirmId}`, { method: 'DELETE' });
      if (res.ok) {
        setWallets(wallets.filter(w => w.id !== deleteConfirmId));
        setDeleteConfirmId(null);
      }
    } catch (error) {
      console.error("Failed to delete data:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const openCreateModal = () => {
    setEditingWallet(null);
    setIsWalletModalOpen(true);
  };

  const openEditModal = (wallet: WalletData) => {
    setEditingWallet(wallet);
    setIsWalletModalOpen(true);
  };

  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);
  };

  const totalAssets = wallets.filter(w => !['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + curr.balance, 0);
  const totalDebts = wallets.filter(w => ['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + curr.balance, 0);
  const netWorth = totalAssets - totalDebts;

  const filteredWallets = wallets.filter(w =>
    w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (w.category && w.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex h-[100dvh] w-full bg-[#050505] text-white overflow-hidden font-sans relative flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">

      {/* --- TOP BAR --- */}
      <div className="flex shrink-0 border-b border-white/5 z-30">
        <div className="hidden md:flex w-64 h-28 items-center px-8 bg-[#050505] border-r border-white/5">
          <h1 className="text-2xl font-serif tracking-widest text-white">
            SAKUIN<span className="text-emerald-500">.</span>
          </h1>
        </div>
        <header className="flex-1 h-20 md:h-28 flex items-center justify-between px-4 md:px-6 lg:px-10 bg-[#050505]">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-serif text-zinc-100 tracking-tight">
              Wallets<span className="text-emerald-500">.</span>
            </h1>
            <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-[0.2em]">
              {wallets.length} total
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-zinc-900 border border-white/5 focus-within:border-zinc-500 transition-colors">
              <Search size={14} className="text-zinc-500" />
              <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent text-xs text-white outline-none w-24 md:w-48 lg:w-64 placeholder:text-zinc-600" />
              {searchQuery && <button onClick={() => setSearchQuery("")} className="text-zinc-600 hover:text-zinc-400 transition-colors"><X size={12} /></button>}
            </div>
            <button
              onClick={openCreateModal}
              className="hidden md:flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black hover:bg-zinc-200 hover:scale-105 active:scale-95 transition-all text-xs font-bold uppercase tracking-widest shadow-[0_0_20px_rgba(255,255,255,0.1)] shrink-0"
            >
              <Plus size={16} /> New Wallet
            </button>
          </div>
        </header>
      </div>

      {/* --- CONTENT --- */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar hideLogo onCreateTransaction={() => setIsTxModalOpen(true)} onCreateWallet={openCreateModal} />

        <main className="flex-1 h-full overflow-y-auto relative pb-20 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">

          {/* NET WORTH BAR */}
          <div className="hidden md:flex items-center gap-10 px-10 py-6 border-b border-white/5 bg-[#0a0a0a]/50">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Net Worth</span>
              <span className={cn("text-3xl font-serif tracking-tight", netWorth < 0 ? "text-red-400" : "text-white")}>
                {formatRupiah(netWorth)}
              </span>
            </div>
            <div className="w-px h-10 bg-white/5" />
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Assets</span>
              <span className="text-sm font-medium text-zinc-200">{formatRupiah(totalAssets)}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Debts</span>
              <span className="text-sm font-medium text-zinc-200">{formatRupiah(totalDebts)}</span>
            </div>
          </div>

          {/* MOBILE: NET WORTH */}
          <div className="md:hidden flex flex-col items-center py-6 border-b border-white/5">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-2">Net Worth</span>
            <span className={cn("text-3xl font-serif tracking-tight", netWorth < 0 ? "text-red-400" : "text-white")}>
              {formatRupiah(netWorth)}
            </span>
            <div className="flex gap-4 mt-3 text-[9px] font-mono uppercase tracking-widest text-zinc-500">
              <span className="text-emerald-500">Assets {formatRupiah(totalAssets)}</span>
              <span className="text-red-500">Debts {formatRupiah(totalDebts)}</span>
            </div>
          </div>

          {/* WALLET LIST */}
          <div className="p-4 md:p-6 lg:p-10 flex flex-col gap-6 md:gap-8">

            {isLoading ? (
              <div className="w-full py-24 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-6 h-6 text-zinc-500 animate-spin mb-4" />
                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Loading wallets...</p>
              </div>
            ) : filteredWallets.length === 0 ? (
              <div className="w-full py-24 flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-3xl">
                <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
                  <Landmark className="w-5 h-5 text-zinc-600" />
                </div>
                <h3 className="text-sm font-serif text-zinc-300 mb-1">No wallets yet</h3>
                <p className="text-[11px] text-zinc-500 font-light">Create your first wallet to start tracking.</p>
              </div>
            ) : (
              <>
                {/* DESKTOP: CARD GRID */}
                <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredWallets.map((wallet) => {
                    const isDebt = ['Paylater', 'Kartu Kredit'].includes(wallet.type);
                    const usedPct = isDebt && wallet.limit ? Math.min((wallet.balance / wallet.limit) * 100, 100) : 0;
                    return (
                      <div key={wallet.id} className="group relative bg-[#0a0a0a] border border-white/5 rounded-2xl hover:border-white/10 transition-all overflow-hidden">
                        <div className={cn("h-[2px] w-full", isDebt ? "bg-red-500/40" : "bg-emerald-500/40")} />
                        <div className="p-5 flex flex-col gap-4">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", isDebt ? "bg-red-500/5 border-red-500/10 text-red-400" : "bg-emerald-500/5 border-emerald-500/10 text-emerald-400")}>
                                {isDebt ? <CreditCard size={18} /> : <Landmark size={18} />}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-zinc-100 truncate max-w-[140px]">{wallet.name}</span>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">{wallet.type}</span>
                                  {wallet.category && (
                                    <>
                                      <span className="text-zinc-700">·</span>
                                      <span className="text-[10px] font-mono text-emerald-500/70 uppercase tracking-widest">{wallet.category}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openEditModal(wallet)} className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-800 hover:text-white transition-colors"><Edit3 size={13} /></button>
                              <button onClick={() => setDeleteConfirmId(wallet.id)} className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-800 hover:text-red-400 transition-colors"><Trash2 size={13} /></button>
                            </div>
                          </div>
                          {isDebt ? (
                            <div className="flex flex-col gap-3">
                              <div className="flex items-end justify-between">
                                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Used</span>
                                <span className="text-xl font-serif text-red-400 tracking-tight">{formatRupiah(wallet.balance)}</span>
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                                  <div className={cn("h-full rounded-full transition-all", usedPct > 80 ? "bg-red-500" : usedPct > 50 ? "bg-yellow-500" : "bg-emerald-500")} style={{ width: `${usedPct}%` }} />
                                </div>
                                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                                  <span>Limit: <span className="text-zinc-400">{formatRupiah(wallet.limit || 0)}</span></span>
                                  <span>Left: <span className="text-emerald-500">{formatRupiah((wallet.limit || 0) - wallet.balance)}</span></span>
                                </div>
                              </div>
                              {wallet.dueDate && (
                                <div className="flex items-center gap-1.5 text-[10px] font-mono text-red-400/80">
                                  <Calendar size={10} /> Due date: {wallet.dueDate}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-end justify-between">
                              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Balance</span>
                              <span className="text-xl font-serif text-emerald-400 tracking-tight">{formatRupiah(wallet.balance)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    onClick={openCreateModal}
                    className="border border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center gap-3 text-zinc-600 hover:border-zinc-600 hover:text-zinc-400 hover:bg-white/[0.01] transition-all min-h-[180px]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-zinc-900/50 border border-zinc-800 flex items-center justify-center">
                      <Plus size={18} />
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-widest">Add Wallet</span>
                  </button>
                </div>

                {/* MOBILE: CARD LAYOUT */}
                <div className="md:hidden flex flex-col gap-3">
                  <AnimatePresence>
                    {filteredWallets.map((wallet) => {
                      const isDebt = ['Paylater', 'Kartu Kredit'].includes(wallet.type);
                      const usedPct = isDebt && wallet.limit ? Math.min((wallet.balance / wallet.limit) * 100, 100) : 0;
                      return (
                        <motion.div
                          key={wallet.id}
                          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                          className="p-4 rounded-2xl bg-[#0a0a0a] border border-white/5 group"
                        >
                          <div className="flex items-center gap-3">
                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border", isDebt ? "bg-red-500/5 border-red-500/10 text-red-400" : "bg-emerald-500/5 border-emerald-500/10 text-emerald-400")}>
                              {isDebt ? <CreditCard size={16} /> : <Landmark size={16} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium text-zinc-200 truncate block">{wallet.name}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">{wallet.type}</span>
                                {wallet.category && (
                                  <>
                                    <span className="text-zinc-700">·</span>
                                    <span className="text-[9px] font-mono text-emerald-500/70 uppercase tracking-widest">{wallet.category}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <span className={cn("text-sm font-mono font-bold shrink-0", isDebt ? "text-red-400" : "text-emerald-400")}>
                              {isDebt ? "-" : ""}{formatRupiah(wallet.balance)}
                            </span>
                          </div>
                          {isDebt && wallet.limit && (
                            <div className="mt-3 flex items-center gap-2">
                              <div className="flex-1 h-1 bg-zinc-900 rounded-full overflow-hidden">
                                <div className={cn("h-full rounded-full", usedPct > 80 ? "bg-red-500" : "bg-yellow-500")} style={{ width: `${Math.min((wallet.balance / wallet.limit) * 100, 100)}%` }} />
                              </div>
                              <span className="text-[9px] font-mono text-zinc-500 shrink-0">
                                {formatRupiah((wallet.limit || 0) - wallet.balance)} left
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5">
                            <button onClick={() => openEditModal(wallet)} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-zinc-900 text-zinc-400 text-[10px] font-mono uppercase tracking-widest hover:text-white transition-colors">
                              <Edit3 size={12} /> Edit
                            </button>
                            <button onClick={() => setDeleteConfirmId(wallet.id)} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-zinc-900 text-zinc-400 text-[10px] font-mono uppercase tracking-widest hover:text-red-400 transition-colors">
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  <button onClick={openCreateModal} className="flex items-center justify-center gap-2 py-4 rounded-2xl border border-dashed border-zinc-800 text-zinc-600 hover:border-zinc-500 hover:text-zinc-300 transition-all">
                    <Plus size={16} />
                    <span className="text-[10px] font-mono uppercase tracking-widest">Add Wallet</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* --- WALLET MODAL (CREATE / EDIT) --- */}
      <WalletModal
        isOpen={isWalletModalOpen}
        onClose={() => { setIsWalletModalOpen(false); setEditingWallet(null); }}
        onSaved={fetchData}
        editingWallet={editingWallet}
      />

      {/* --- DELETE CONFIRMATION --- */}
      <AnimatePresence>
        {deleteConfirmId && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDeleteConfirmId(null)} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200]" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-[#0a0a0a] border border-red-500/20 rounded-3xl p-6 z-[201] shadow-[0_20px_50px_rgba(239,68,68,0.1)]"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 shrink-0">
                  <AlertTriangle size={20} className="text-red-500" />
                </div>
                <div>
                  <h3 className="text-lg font-serif text-white">Delete Wallet</h3>
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">This action cannot be undone</p>
                </div>
              </div>

              {(() => {
                const w = wallets.find(x => x.id === deleteConfirmId);
                if (!w) return null;
                const isDebt = ['Paylater', 'Kartu Kredit'].includes(w.type);
                return (
                  <div className="bg-zinc-900/50 rounded-2xl p-4 border border-white/5 mb-6">
                    <div className="flex items-center gap-3 mb-3">
                      <div className={cn("w-10 h-7 rounded bg-gradient-to-r flex items-center justify-center border border-white/10", isDebt ? "from-red-500/20 to-orange-500/20" : "from-emerald-500/20 to-teal-500/20")}>
                        {isDebt ? <CreditCard size={14} className="text-red-400" /> : <Landmark size={14} className="text-emerald-400" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">{w.name}</p>
                        <div className="flex items-center gap-1.5">
                          <p className="text-[9px] font-mono uppercase tracking-widest text-zinc-500">{w.type}</p>
                          {w.category && (
                            <>
                              <span className="text-zinc-700">·</span>
                              <p className="text-[9px] font-mono uppercase tracking-widest text-emerald-500/70">{w.category}</p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-white/5">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{isDebt ? 'Current Debt' : 'Balance'}</span>
                      <span className={cn("text-sm font-serif", isDebt ? "text-red-400" : "text-emerald-400")}>
                        {formatRupiah(w.balance)}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
                All transactions linked to this wallet will also be removed permanently.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 py-3.5 rounded-xl bg-zinc-900 text-zinc-300 text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="flex-1 py-3.5 rounded-xl bg-red-500 text-white text-xs font-bold uppercase tracking-widest hover:bg-red-600 transition-colors shadow-[0_0_15px_rgba(239,68,68,0.2)] disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 className="animate-spin mx-auto" size={16} /> : "Delete"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <TransactionModal isOpen={isTxModalOpen} onClose={() => setIsTxModalOpen(false)} onSaved={fetchData} />
    </div>
  );
}
