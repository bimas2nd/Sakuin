'use client';

import React, { useState, useEffect } from "react";
import { Sidebar } from "@/components/ui/sidebar";
import { Plus, Trash2, Landmark, CreditCard, Calendar, X, Loader2, GripHorizontal, Edit3, Tag, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

type WalletType = 'Bank' | 'e-Wallet' | 'Paylater' | 'Kartu Kredit' | 'Tunai';
const WALLET_TYPES: WalletType[] = ['Tunai', 'Bank', 'e-Wallet', 'Paylater', 'Kartu Kredit'];

interface WalletData {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  limit?: number | null; 
  dueDate?: string; 
}

export default function WalletPage() {
  const [wallets, setWallets] = useState<WalletData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // MODAL STATES
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    type: "Bank" as WalletType,
    balance: "",
    dueDate: ""
  });

  // 1. TARIK DATA
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/wallets', { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWallets(data);
      }
    } catch (error) {
      console.error("Gagal narik data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 2. SIMPAN & EDIT DOMPET
  const handleSubmitWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const isDebt = ['Paylater', 'Kartu Kredit'].includes(formData.type);
    const inputVal = parseFloat(formData.balance.replace(/\./g, ""));

    const payload = {
      name: formData.name,
      type: formData.type,
      balance: isDebt ? 0 : (inputVal || 0),
      limit: isDebt ? (inputVal || 0) : null,
      dueDate: formData.dueDate || undefined 
    };

    try {
      const url = editingId ? `/api/wallets/${editingId}` : '/api/wallets';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        fetchData(); 
        closeModal();
      }
    } catch (error) {
      console.error("Gagal nyimpen data:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. EKSEKUSI HAPUS DOMPET
  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      const res = await fetch(`/api/wallets/${deleteConfirmId}`, { method: 'DELETE' });
      if (res.ok) {
        setWallets(wallets.filter(w => w.id !== deleteConfirmId));
        setDeleteConfirmId(null); // Tutup modal setelah sukses
      }
    } catch (error) {
      console.error("Gagal hapus data:", error);
    }
  };

  // HELPER BUKA MODAL EDIT
  const openEditModal = (wallet: WalletData) => {
    setEditingId(wallet.id);
    const isDebt = ['Paylater', 'Kartu Kredit'].includes(wallet.type);
    const nominal = isDebt ? (wallet.limit || 0) : wallet.balance;
    
    setFormData({
      name: wallet.name,
      type: wallet.type,
      balance: new Intl.NumberFormat("id-ID").format(nominal),
      dueDate: wallet.dueDate || ""
    });
    setIsModalOpen(true);
  };

  // HELPER TUTUP MODAL FORM
  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormData({ name: "", type: "Bank", balance: "", dueDate: "" });
  };

  const handleBalanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, "");
    if (!value) { setFormData({ ...formData, balance: "" }); return; }
    const formatted = new Intl.NumberFormat("id-ID").format(Number(value));
    setFormData({ ...formData, balance: formatted });
  };

  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);
  };

  const totalAssets = wallets.filter(w => !['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + curr.balance, 0);
  const totalDebts = wallets.filter(w => ['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + curr.balance, 0);
  const netWorth = totalAssets - totalDebts;

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white font-sans overflow-hidden">
      <Sidebar />

      <main className="flex-1 p-6 md:p-10 overflow-y-auto relative [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        
        {/* HEADER KEKAYAAN */}
        <div className="flex flex-col items-center justify-center mb-12 py-6 md:py-10 border-b border-white/5 relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[100px] bg-white/[0.02] blur-[80px] pointer-events-none rounded-full" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-3 relative z-10">Sisa Kekayaan Lu (Aset - Beban)</span>
          <h1 className={cn("text-4xl md:text-6xl font-serif tracking-tighter mb-5 relative z-10", netWorth < 0 ? "text-red-400" : "text-white")}>
            {formatRupiah(netWorth)}
          </h1>
          <div className="flex gap-6 text-[10px] font-mono uppercase tracking-widest text-zinc-500 relative z-10 bg-[#0a0a0a] px-4 py-2 rounded-full border border-white/5">
             <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-500"/> Aset: <span className="text-zinc-300">{formatRupiah(totalAssets)}</span></div>
             <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"/> Tagihan: <span className="text-zinc-300">{formatRupiah(totalDebts)}</span></div>
          </div>
        </div>

        {/* LIST KARTU DOMPET */}
        <div className="max-w-5xl mx-auto pb-20">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-lg md:text-xl font-serif text-zinc-200">Rincian Sarang Duit</h2>
            <button 
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 text-[10px] md:text-xs uppercase tracking-widest font-bold bg-white text-black px-5 py-3 rounded-full hover:bg-zinc-200 hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)]"
            >
              <Plus size={14} /> Tambah Baru
            </button>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20"><Loader2 className="animate-spin text-white" size={32} /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              
              <AnimatePresence>
                {wallets.map((wallet) => {
                  const isDebt = ['Paylater', 'Kartu Kredit'].includes(wallet.type);
                  return (
                    <motion.div 
                      key={wallet.id}
                      initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                      className="relative p-6 rounded-3xl bg-gradient-to-br from-[#0f0f0f] to-[#050505] border border-white/5 hover:border-white/10 transition-all group overflow-hidden shadow-2xl"
                    >
                      <div className={cn("absolute -top-10 -right-10 w-32 h-32 blur-[50px] opacity-20 transition-all duration-500 group-hover:scale-150 group-hover:opacity-40", isDebt ? "bg-red-500" : "bg-emerald-500")} />
                      
                      <div className="flex justify-between items-start mb-8 z-10 relative">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-12 h-8 rounded bg-gradient-to-r flex items-center justify-center border border-white/10", isDebt ? "from-red-500/20 to-orange-500/20" : "from-emerald-500/20 to-teal-500/20")}>
                            {isDebt ? <CreditCard size={16} className="text-red-400" /> : <Landmark size={16} className="text-emerald-400" />}
                          </div>
                          <GripHorizontal size={20} className="text-zinc-800" />
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                          <button onClick={() => openEditModal(wallet)} className="text-zinc-500 hover:text-white p-2 rounded-full border border-white/5 bg-[#050505] transition-colors"><Edit3 size={14} /></button>
                          <button onClick={() => setDeleteConfirmId(wallet.id)} className="text-zinc-500 hover:text-red-500 p-2 rounded-full border border-white/5 bg-[#050505] transition-colors"><Trash2 size={14} /></button>
                        </div>
                      </div>
                      
                      <div className="relative z-10">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">{wallet.type}</p>
                          {isDebt && wallet.dueDate && (
                            <div className="flex items-center gap-1.5 text-[9px] font-mono bg-red-500/10 text-red-400 px-2 py-1 rounded border border-red-500/20 uppercase tracking-widest">
                              <Calendar size={10} /> Tgl {wallet.dueDate}
                            </div>
                          )}
                        </div>
                        <h3 className="text-xl font-serif text-white mb-1 truncate tracking-wide">{wallet.name}</h3>
                        
                        {isDebt ? (
                          <div className="mt-3 flex flex-col gap-1">
                            <div className="flex justify-between items-center">
                                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Limit Plafond</p>
                                <p className="text-sm font-medium text-white">{formatRupiah(wallet.limit || 0)}</p>
                            </div>
                            <div className="flex justify-between items-center">
                                <p className="text-[10px] font-mono text-red-400 uppercase tracking-widest">Tagihan</p>
                                <p className="text-lg font-serif text-red-400">{formatRupiah(wallet.balance)}</p>
                            </div>
                            <div className="mt-2 pt-2 border-t border-white/10 flex justify-between items-center">
                                <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">Sisa</p>
                                <p className="text-sm font-medium text-emerald-500">{formatRupiah((wallet.limit || 0) - wallet.balance)}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-2xl font-medium mt-2 tracking-tight text-emerald-400">
                            {formatRupiah(wallet.balance)}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              
              <button onClick={() => setIsModalOpen(true)} className="p-6 h-full min-h-[190px] rounded-3xl border border-dashed border-zinc-800 bg-[#050505]/50 flex flex-col items-center justify-center gap-4 text-zinc-600 hover:border-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50 transition-all group">
                <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center group-hover:scale-110 transition-transform"><Plus size={20} /></div>
                <span className="text-[10px] uppercase font-mono tracking-widest">Tambah Sarang Duit</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {/* ============================================================== */}
      {/* MODAL 1: FORM TAMBAH / EDIT DOMPET (PREMIUM UI)                */}
      {/* ============================================================== */}
      <AnimatePresence>
        {isModalOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeModal} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]" />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} 
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-lg bg-[#0a0a0a] border border-zinc-800 rounded-[2rem] p-6 md:p-8 z-[101] shadow-[0_30px_60px_rgba(0,0,0,0.8)] overflow-hidden"
            >
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-white/5 blur-[50px] rounded-full pointer-events-none" />

              <div className="flex items-center justify-between mb-8 relative z-10">
                <div className="flex flex-col">
                  <h3 className="text-2xl font-serif text-white tracking-tight">{editingId ? "Edit Sarang Duit" : "Sarang Duit Baru"}</h3>
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">Konfigurasi dompet lu</p>
                </div>
                <button onClick={closeModal} className="p-2 bg-zinc-900 border border-white/5 rounded-full text-zinc-500 hover:text-white transition-colors"><X size={16} /></button>
              </div>

              <form onSubmit={handleSubmitWallet} className="flex flex-col gap-6 relative z-10">
                
                {/* UPGRADE 1: Kategori jadi Pill Buttons (Bukan Select lagi) */}
                <div className="flex flex-col gap-3">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Kategori</label>
                  <div className="flex flex-wrap gap-2">
                    {WALLET_TYPES.map(type => (
                      <button 
                        key={type} type="button" 
                        onClick={() => setFormData({...formData, type, dueDate: ""})}
                        className={cn("px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold rounded-xl border transition-all", formData.type === type ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]" : "bg-[#050505] text-zinc-500 border-zinc-800 hover:border-zinc-600")}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Nama Panggilan</label>
                  <div className="relative flex items-center bg-[#050505] border border-zinc-800 rounded-xl focus-within:border-zinc-500 transition-colors">
                    <div className="pl-4 pr-2"><Tag size={16} className="text-zinc-600" /></div>
                    <input 
                      type="text" required placeholder="Contoh: Seabank Gaji" 
                      value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} 
                      className="w-full bg-transparent pr-4 py-3.5 text-sm text-white placeholder:text-zinc-700 focus:outline-none" 
                    />
                  </div>
                </div>

                <div className={cn("grid gap-4 transition-all duration-300", ['Paylater', 'Kartu Kredit'].includes(formData.type) ? "grid-cols-2" : "grid-cols-1")}>
                  
                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                      {['Paylater', 'Kartu Kredit'].includes(formData.type) ? "Limit (Rp)" : "Saldo Real (Rp)"}
                    </label>
                    <div className="relative flex items-center bg-[#050505] border border-zinc-800 rounded-xl focus-within:border-zinc-500 transition-colors">
                      <span className="pl-4 pr-1 text-zinc-500 text-sm font-medium">Rp</span>
                      <input 
                        type="text" required placeholder="0" inputMode="numeric" 
                        value={formData.balance} onChange={handleBalanceChange} 
                        className="w-full bg-transparent pr-4 py-3.5 text-sm text-white placeholder:text-zinc-700 focus:outline-none" 
                      />
                    </div>
                  </div>

                  {/* UPGRADE 2: Input Tanggal Premium */}
                  <AnimatePresence>
                    {['Paylater', 'Kartu Kredit'].includes(formData.type) && (
                      <motion.div initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }} className="flex flex-col gap-2">
                        <label className="text-[10px] font-mono uppercase tracking-widest text-red-400">Jatuh Tempo</label>
                        <div className="relative flex items-center bg-[#050505] border border-red-500/20 rounded-xl focus-within:border-red-500/50 transition-colors">
                          <div className="pl-4 pr-1"><Calendar size={14} className="text-red-400" /></div>
                          <span className="text-sm font-medium text-red-400/50 pr-1">Tgl</span>
                          <input 
                            type="number" min="1" max="31" required placeholder="1-31" 
                            value={formData.dueDate} onChange={(e) => setFormData({...formData, dueDate: e.target.value})} 
                            className="w-full bg-transparent pr-4 py-3.5 text-sm text-white placeholder:text-red-500/30 focus:outline-none" 
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                </div>

                <button disabled={isSubmitting} className="w-full mt-2 py-4 rounded-xl bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)]">
                  {isSubmitting ? <Loader2 className="animate-spin mx-auto" size={16} /> : (editingId ? "Simpan Perubahan" : "Validasi Dompet")}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* MODAL 2: KONFIRMASI HAPUS (PREMIUM UI GANTIIN window.confirm)  */}
      {/* ============================================================== */}
      <AnimatePresence>
        {deleteConfirmId && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200]" />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} 
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-[#0a0a0a] border border-red-500/20 rounded-3xl p-6 text-center z-[201] shadow-[0_20px_50px_rgba(239,68,68,0.1)]"
            >
              <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                <AlertTriangle size={24} className="text-red-500" />
              </div>
              <h3 className="text-xl font-serif text-white mb-2">Hapus Sarang Duit?</h3>
              <p className="text-xs text-zinc-400 mb-8 leading-relaxed">
                Awas bos! Kalau lu hapus, semua history transaksi yang nyangkut di dompet ini juga bakal ikut lenyap. Yakin nih?
              </p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setDeleteConfirmId(null)} 
                  className="flex-1 py-3.5 rounded-xl bg-zinc-900 text-zinc-300 text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 transition-colors"
                >
                  Gak Jadi
                </button>
                <button 
                  onClick={confirmDelete} 
                  className="flex-1 py-3.5 rounded-xl bg-red-500 text-white text-xs font-bold uppercase tracking-widest hover:bg-red-600 transition-colors shadow-[0_0_15px_rgba(239,68,68,0.2)]"
                >
                  Musnahkan
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}