'use client';

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowRightLeft, ArrowUpRight, ArrowDownRight, Search, 
  Calendar, Wallet, Briefcase, Activity, Inbox, Plus, 
  ChevronDown, Tag, LayoutGrid, CreditCard, X, Loader2,
  Pencil, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";

// KATEGORI SINGKAT BIAR CAKEP DI PILL BUTTONS
const EXPENSE_CATEGORIES = [
  "Makan / Minum", "Hiburan / Gacha", "Transportasi", 
  "Kebutuhan Pokok", "Fashion / Outfit", "Lainnya"
];

const INCOME_CATEGORIES = [
  "Gaji / Honor", "Proyekan", "Uang Saku", "Lainnya"
];

type TimeFilter = 'Harian' | 'Mingguan' | 'Bulanan' | 'Semua';
const FILTERS: TimeFilter[] = ['Harian', 'Mingguan', 'Bulanan', 'Semua'];

const TYPE_TABS = [
  { id: 'all', label: 'Semua', icon: null },
  { id: 'income', label: 'Masuk', icon: <ArrowDownRight size={12} /> },
  { id: 'expense', label: 'Keluar', icon: <ArrowUpRight size={12} /> },
  { id: 'transfer', label: 'Transfer', icon: <ArrowRightLeft size={12} /> }
] as const;

const getWeekNumber = (d: Date) => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
};

export default function TransactionsPage() {
  const { data: session } = useSession();
  
  const [transactions, setTransactions] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(8); 

  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "income" | "expense" | "transfer">("all");
  
  const [activeFilter, setActiveFilter] = useState<TimeFilter>('Harian');
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<string>(today.toISOString().split('T')[0]);
  const [selectedWeek, setSelectedWeek] = useState<string>(getWeekNumber(today));
  const [selectedMonth, setSelectedMonth] = useState<string>(today.toISOString().slice(0, 7));

  // STATE MODAL FORM
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null); 
  
  const [txType, setTxType] = useState<"expense" | "income" | "transfer">("expense");
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState("");
  const [selectedWalletId, setSelectedWalletId] = useState<string>(""); 
  const [targetWalletId, setTargetWalletId] = useState<string>(""); 
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const resTx = await fetch("/api/transactions", { cache: "no-store" });
      if (resTx.ok) setTransactions(await resTx.json());
      
      const resWallet = await fetch("/api/wallets", { cache: "no-store" });
      if (resWallet.ok) {
        const walletData = await resWallet.json();
        setWallets(walletData);
        if (walletData.length > 0 && !selectedWalletId) setSelectedWalletId(walletData[0].id);
      }
    } catch (error) {
      console.error("Gagal narik data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setDate(new Date().toISOString().split('T')[0]);
    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    return transactions.filter(tx => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesSearch = tx.title.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q) || (tx.wallet?.name || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      const txDateObj = new Date(tx.date);
      const txDateStr = txDateObj.toISOString().split('T')[0];

      if (activeFilter === 'Harian') return txDateStr === selectedDate;
      if (activeFilter === 'Mingguan') {
        if (!selectedWeek) return true;
        const [y, w] = selectedWeek.split('-W');
        const d = new Date(txDateObj);
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
        const week1 = new Date(d.getFullYear(), 0, 4);
        const txWeekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
        return d.getFullYear() === parseInt(y) && txWeekNum === parseInt(w);
      }
      if (activeFilter === 'Bulanan') return txDateStr.startsWith(selectedMonth);
      return true; 
    });
  }, [transactions, activeFilter, selectedDate, selectedMonth, selectedWeek, filterType, searchQuery]);

  useEffect(() => {
    setVisibleCount(8);
  }, [activeFilter, selectedDate, selectedWeek, selectedMonth, filterType, searchQuery]);

  // RESET FORM BUAT BIKIN BARU
  const handleOpenNew = () => {
    setEditingId(null);
    setTxType("expense");
    setAmount("");
    setTitle("");
    setCategory(EXPENSE_CATEGORIES[0]);
    setDate(new Date().toISOString().split('T')[0]);
    setTargetWalletId("");
    setIsModalOpen(true);
  };

  // POPULATE FORM BUAT EDIT
  const handleEdit = (tx: any) => {
    setEditingId(tx.id);
    setTxType(tx.type);
    setAmount(new Intl.NumberFormat("id-ID").format(tx.amount));
    setTitle(tx.title);
    setCategory(tx.category);
    setSelectedWalletId(tx.walletId);
    if (tx.targetWalletId) setTargetWalletId(tx.targetWalletId);
    setDate(new Date(tx.date).toISOString().split('T')[0]);
    setIsModalOpen(true);
  };

  // EKSEKUSI DELETE
  const handleDelete = async (id: string) => {
    if (!confirm("Yakin mau hapus transaksi ini secara permanen?")) return;
    
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
      } else {
        alert("Gagal menghapus data!");
      }
    } catch (error) {
      alert("Server ngambek bos.");
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, ""); 
    if (!rawValue) { setAmount(""); return; }
    setAmount(new Intl.NumberFormat("id-ID").format(Number(rawValue)));
  };

  const handleTypeChange = (type: "expense" | "income" | "transfer") => {
    setTxType(type);
    if (type === "expense") setCategory(EXPENSE_CATEGORIES[0]);
    if (type === "income") setCategory(INCOME_CATEGORIES[0]);
    if (type === "transfer") setCategory("Transfer"); 
  };

  // EKSEKUSI SAVE (BISA POST / BISA PUT)
  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !title || !selectedWalletId) return alert("Data belom lengkap bos!");
    if (txType === 'transfer' && !targetWalletId) return alert("Pilih dompet tujuan dulu bos!");
    if (txType === 'transfer' && selectedWalletId === targetWalletId) return alert("Sarang asal dan tujuan ga boleh sama!");
    
    setIsSubmitting(true);
    const rawAmount = parseInt(amount.replace(/\./g, ""), 10);
    
    const url = editingId ? `/api/transactions/${editingId}` : `/api/transactions`;
    const method = editingId ? "PUT" : "POST";
    
    try {
      const res = await fetch(url, {
        method: method, 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          walletId: selectedWalletId, targetWalletId: txType === 'transfer' ? targetWalletId : undefined,
          type: txType, amount: rawAmount, title: title, category: category, date: date 
        })
      });
      if (res.ok) {
        setIsModalOpen(false); 
        fetchData(); 
      } else {
        alert("Gagal nyimpen bos!");
      }
    } catch (error) { 
      alert("Server ngambek."); 
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);
  const displayedTxs = filteredData.slice(0, visibleCount);

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white overflow-hidden font-sans relative">
      <Sidebar />
      <main className="flex-1 flex flex-col h-screen overflow-y-auto overflow-x-hidden relative pb-20 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-white/[0.01] blur-[150px] pointer-events-none -z-10" />

        {/* ======================================================= */}
        {/* HEADER FIXED: Diturunin ke h-[105px] biar RATA Kanan-Kiri */}
        {/* ======================================================= */}
        <header className="h-[105px] w-full border-b border-white/5 sticky top-0 bg-[#050505]/80 backdrop-blur-xl z-20">
          <div className="w-full max-w-5xl mx-auto h-full px-6 lg:px-10 flex items-center justify-between">
            <div className="flex items-center gap-8"> 
              <h1 className="text-3xl font-serif text-zinc-100 tracking-tight">Riwayat <span className="text-zinc-500 italic">Transaksi.</span></h1>
              <div className="h-6 w-px bg-white/10 hidden md:block" />
              <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-[0.2em] hidden md:flex items-center gap-2">
                Total {transactions.length} catatan
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden md:flex items-center gap-2 px-4 py-2.5 rounded-full bg-zinc-900 border border-white/5 focus-within:border-zinc-500 transition-colors">
                <Search size={14} className="text-zinc-500" />
                <input type="text" placeholder="Cari deskripsi..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent text-xs text-white outline-none w-48 lg:w-64 placeholder:text-zinc-600" />
              </div>
            </div>
          </div>
        </header>

        <div className="w-full max-w-5xl mx-auto p-6 lg:p-10 flex flex-col gap-6">
          
          <button onClick={handleOpenNew} className="w-full relative overflow-hidden group rounded-[2rem] bg-zinc-900/40 border border-dashed border-zinc-700 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all p-5 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-emerald-500/10 blur-[60px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            <div className="flex items-center gap-4 text-left relative z-10">
              <div className="w-12 h-12 rounded-full bg-zinc-800 group-hover:bg-emerald-500/20 group-hover:text-emerald-400 text-zinc-400 flex items-center justify-center transition-colors"><Plus size={20} /></div>
              <div>
                <h3 className="text-base font-serif text-white group-hover:text-emerald-300 transition-colors">Catat Transaksi Baru</h3>
                <p className="text-[11px] text-zinc-500 font-light mt-0.5">Tekan di sini buat nambah pemasukan atau pengeluaran lu hari ini.</p>
              </div>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 bg-black px-4 py-2 rounded-full border border-white/5 group-hover:border-emerald-500/30 group-hover:text-emerald-400 transition-all relative z-10 hidden md:block">Buat Catatan</span>
          </button>

          <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 mt-4 border-b border-white/5 pb-6">
            
            {/* TABS TIPE (KIRI) */}
            <div className="flex gap-1 p-1 bg-zinc-900/50 rounded-xl border border-white/5 overflow-x-auto w-full xl:w-auto shrink-0 [&::-webkit-scrollbar]:hidden relative">
              {TYPE_TABS.map(tab => (
                <button 
                  key={tab.id} onClick={() => setFilterType(tab.id as any)} 
                  className={cn("relative px-4 py-2 rounded-lg text-[11px] font-bold transition-all font-mono uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap", filterType === tab.id ? "text-white" : "text-zinc-500 hover:text-zinc-300")}
                >
                  {filterType === tab.id && (
                    <motion.div layoutId="activeType" className="absolute inset-0 bg-white/10 rounded-lg border border-white/10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">{tab.icon} {tab.label}</span>
                </button>
              ))}
            </div>

            {/* ======================================================= */}
            {/* TABS WAKTU & KALENDER (DIKUNCI TINGGINYA JADI 44px)   */}
            {/* ======================================================= */}
            <div className="flex flex-col md:flex-row items-center gap-3 w-full xl:w-auto">
              
              <div className="flex items-center p-1 h-[44px] bg-[#0a0a0a] border border-white/5 rounded-full overflow-x-auto shadow-sm [&::-webkit-scrollbar]:hidden relative">
                {FILTERS.map(f => (
                  <button 
                    key={f} onClick={() => setActiveFilter(f)} 
                    className={cn("relative flex items-center justify-center h-full px-5 rounded-full text-[10px] font-bold tracking-widest uppercase transition-all whitespace-nowrap", activeFilter === f ? "text-black" : "text-zinc-500 hover:text-white")}
                  >
                    {activeFilter === f && (
                      <motion.div layoutId="activeTime" className="absolute inset-0 bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,0.2)]" transition={{ type: "spring", stiffness: 300, damping: 30 }} />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5"><Calendar size={12} /> {f}</span>
                  </button>
                ))}
              </div>

              <div className={cn(
                "flex items-center gap-3 bg-[#0a0a0a] border px-4 h-[44px] rounded-full shadow-sm transition-all duration-300 w-[150px] shrink-0",
                activeFilter === 'Semua' ? "opacity-0 pointer-events-none border-transparent" : "border-white/10 hover:border-zinc-500"
              )}>
                <Calendar size={14} className="text-zinc-500 shrink-0" />
                {activeFilter === 'Harian' && <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent w-full text-[11px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                {activeFilter === 'Mingguan' && <input type="week" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)} className="bg-transparent w-full text-[11px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                {activeFilter === 'Bulanan' && <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="bg-transparent w-full text-[11px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
              </div>
            </div>
          </div>

          {/* LIST TRANSAKSI */}
          {isLoading ? (
            <div className="w-full py-24 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 text-zinc-500 animate-spin mb-4" />
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Membongkar brankas...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full border border-dashed border-zinc-800 rounded-3xl py-24 flex flex-col items-center justify-center text-center bg-zinc-900/10 mt-4">
              <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4"><Inbox className="w-5 h-5 text-zinc-600" /></div>
              <h3 className="text-sm font-serif text-zinc-300 mb-1">Ga ada jejak duit</h3>
              <p className="text-[11px] text-zinc-500 max-w-xs font-light">Belum ada transaksi di filter ini bos.</p>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-2.5 mt-2">
              <AnimatePresence>
                {displayedTxs.map((tx) => (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    key={tx.id} 
                    className="flex items-center justify-between py-3 px-4 bg-[#0a0a0a] border border-white/5 rounded-[1rem] hover:border-zinc-700 transition-all group overflow-hidden"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border", tx.type === 'income' ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/10" : tx.type === 'transfer' ? "bg-blue-500/5 text-blue-400 border-blue-500/10" : "bg-red-500/5 text-red-400 border-red-500/10")}>
                        {tx.type === 'income' ? <Briefcase size={16} /> : tx.type === 'transfer' ? <ArrowRightLeft size={16} /> : <Activity size={16} />}
                      </div>
                      
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-zinc-200 truncate">{tx.title}</span>
                        <div className="flex items-center gap-2 text-[9px] text-zinc-500 font-mono mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-white/5 truncate max-w-[90px] md:max-w-[120px]">{tx.category}</span>
                          <div className="flex items-center gap-1 hidden md:flex"><Wallet size={9}/> {tx.wallet?.name || 'Dompet'}</div>
                          <div className="flex items-center gap-1"><Calendar size={9} /> {new Date(tx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 min-w-[100px] relative">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-2 group-hover:translate-x-0 absolute right-full mr-4 bg-[#050505] shadow-[-10px_0_20px_#050505] px-2 py-1.5 rounded-lg border border-zinc-800 z-10">
                        <button onClick={() => handleEdit(tx)} className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-blue-400 transition-colors" title="Edit"><Pencil size={12}/></button>
                        <button onClick={() => handleDelete(tx.id)} className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-red-400 transition-colors" title="Hapus"><Trash2 size={12}/></button>
                      </div>

                      <span className={cn("text-sm font-mono font-bold tracking-tight shrink-0 transition-opacity group-hover:opacity-30", tx.type === 'income' ? "text-emerald-400" : tx.type === 'transfer' ? "text-blue-400" : "text-zinc-300")}>
                        {tx.type === 'income' ? "+" : tx.type === 'transfer' ? "" : "-"} {formatRupiah(tx.amount)}
                      </span>
                    </div>

                  </motion.div>
                ))}
              </AnimatePresence>

              {visibleCount < filteredData.length && (
                <button onClick={() => setVisibleCount(prev => prev + 8)} className="w-full mt-2 py-5 border border-dashed border-zinc-800 rounded-[1rem] text-zinc-500 hover:text-white hover:border-zinc-600 hover:bg-zinc-900/30 transition-all flex flex-col items-center justify-center gap-1.5 group">
                  <ChevronDown size={18} className="group-hover:translate-y-1 transition-transform" />
                  <span className="text-[9px] font-mono uppercase tracking-widest">Lihat Selengkapnya</span>
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* MODAL FORM CATAT/EDIT TRANSAKSI */}
      <AnimatePresence>
        {isModalOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]" />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} 
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-lg bg-[#0a0a0a] border border-zinc-800 rounded-[2rem] p-6 md:p-8 z-[101] shadow-[0_30px_60px_rgba(0,0,0,0.8)] overflow-visible"
            >
              <div className={cn(
                "absolute -top-20 -right-20 w-40 h-40 blur-[50px] rounded-full pointer-events-none transition-colors duration-500 -z-10",
                txType === 'expense' ? "bg-red-500/10" : txType === 'income' ? "bg-emerald-500/10" : "bg-blue-500/10"
              )} />

              <div className="flex items-center justify-between mb-8 relative z-10">
                <div className="flex flex-col">
                  <h3 className="text-2xl font-serif text-white tracking-tight">{editingId ? "Edit Jejak" : "Catat Jejak"}</h3>
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">{editingId ? "Revisi data yang salah" : "Input catatan kas lu"}</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 bg-zinc-900 border border-white/5 rounded-full text-zinc-500 hover:text-white transition-colors"><X size={16} /></button>
              </div>

              <form onSubmit={handleSaveTransaction} className="flex flex-col gap-5 relative z-10">
                
                <div className="flex p-1 bg-zinc-900/60 border border-white/5 rounded-full relative">
                  <button type="button" onClick={() => handleTypeChange('expense')} className={cn("flex-1 py-3 text-[11px] font-bold uppercase tracking-widest rounded-full transition-all flex items-center justify-center gap-2", txType === 'expense' ? "bg-red-500/10 text-red-400 border border-red-500/20 shadow-md" : "text-zinc-500 hover:text-zinc-300 border border-transparent")}>
                    <ArrowUpRight size={14} /> Keluar
                  </button>
                  <button type="button" onClick={() => handleTypeChange('income')} className={cn("flex-1 py-3 text-[11px] font-bold uppercase tracking-widest rounded-full transition-all flex items-center justify-center gap-2", txType === 'income' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-md" : "text-zinc-500 hover:text-zinc-300 border border-transparent")}>
                    <ArrowDownRight size={14} /> Masuk
                  </button>
                  <button type="button" onClick={() => handleTypeChange('transfer')} className={cn("flex-1 py-3 text-[11px] font-bold uppercase tracking-widest rounded-full transition-all flex items-center justify-center gap-1.5", txType === 'transfer' ? "bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-md" : "text-zinc-500 hover:text-zinc-300 border border-transparent")}>
                    <ArrowRightLeft size={14} /> Pindah
                  </button>
                </div>

                <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors mt-2">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Nominal Uang (Rp)</label>
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-serif text-zinc-400">Rp</span>
                    <input type="text" required placeholder="50.000" inputMode="numeric" value={amount} onChange={handleAmountChange} className="w-full bg-transparent text-2xl font-mono text-white outline-none placeholder:text-zinc-800" />
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Nama / Judul Transaksi</label>
                  <div className="flex items-center gap-3">
                    <Tag size={16} className="text-zinc-600 shrink-0" />
                    <input type="text" required placeholder={txType === 'transfer' ? "Pindahin Gaji..." : "Beli Kopi..."} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700" />
                  </div>
                </div>

                {txType !== 'transfer' && (
                  <div className="flex flex-col gap-3 pt-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Kategori</label>
                    <div className="flex flex-wrap gap-2">
                      {(txType === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(cat => (
                        <button 
                          key={cat} type="button" onClick={() => setCategory(cat)}
                          className={cn("px-4 py-2 text-[10px] uppercase tracking-widest font-bold rounded-xl border transition-all", category === cat ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]" : "bg-[#050505] text-zinc-500 border-zinc-800 hover:border-zinc-600")}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className={cn("grid gap-6 pt-2", txType === 'transfer' ? "grid-cols-2" : "grid-cols-1")}>
                  <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{txType === 'transfer' ? "Sarang Asal" : "Sarang Duit"}</label>
                    <div className="flex items-center gap-3 relative">
                      <Wallet size={16} className={txType === 'transfer' ? "text-red-400" : "text-zinc-600"} />
                      <select required value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)} className="w-full bg-transparent text-sm text-white focus:outline-none appearance-none cursor-pointer">
                        <option value="" disabled className="bg-black text-zinc-500">Pilih Sarang...</option>
                        {wallets.map(w => <option key={w.id} value={w.id} className="bg-black">{w.name}</option>)}
                      </select>
                      <ChevronDown size={14} className="text-zinc-500 absolute right-0 pointer-events-none" />
                    </div>
                  </div>

                  <AnimatePresence>
                    {txType === 'transfer' && (
                      <motion.div initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }} className="flex flex-col gap-2 border-b border-zinc-800 pb-2">
                        <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Sarang Tujuan</label>
                        <div className="flex items-center gap-3 relative">
                          <ArrowDownRight size={16} className="text-blue-400" />
                          <select required value={targetWalletId} onChange={(e) => setTargetWalletId(e.target.value)} className="w-full bg-transparent text-sm text-white focus:outline-none appearance-none cursor-pointer">
                            <option value="" disabled className="bg-black text-zinc-500">Pilih Tujuan...</option>
                            {wallets.map(w => <option key={w.id} value={w.id} className="bg-black" disabled={w.id === selectedWalletId}>{w.name}</option>)}
                          </select>
                          <ChevronDown size={14} className="text-zinc-500 absolute right-0 pointer-events-none" />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 justify-center">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Tanggal</label>
                    <div className="flex items-center gap-2">
                      <Calendar size={16} className="text-zinc-600" />
                      <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer" />
                    </div>
                  </div>
                  
                  <button type="submit" disabled={isSubmitting || wallets.length === 0} className={cn("w-full py-4 rounded-full text-black text-xs font-bold uppercase tracking-widest transition-all shadow-xl active:scale-95", txType === 'expense' ? "bg-white hover:bg-zinc-200" : txType === 'income' ? "bg-emerald-400 hover:bg-emerald-300" : "bg-blue-400 hover:bg-blue-300", (isSubmitting || wallets.length === 0) && "opacity-50 cursor-not-allowed")}>
                    {wallets.length === 0 ? "Bikin Dompet Dulu!" : isSubmitting ? <Loader2 className="animate-spin mx-auto" size={16} /> : editingId ? "Simpan Perubahan" : "Simpan Catatan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}