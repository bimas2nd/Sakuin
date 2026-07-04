'use client';

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react"; 
import { Sidebar } from "@/components/ui/sidebar";
import { 
  Wallet, Flame, Plus, Bell, Search, ArrowUpRight, ArrowDownRight,
  Briefcase, Activity, X, Calendar, Tag, ArrowDownCircle, ArrowUpCircle, 
  LayoutGrid, ChevronDown, CreditCard, Edit2, Trash2, AlertTriangle
} from "lucide-react";
import { cn } from "@/lib/utils";

const EXPENSE_CATEGORIES = [
  "F&B (Makan/Kopi Skena)", "Entertainment (Game/Gacha/Langganan)",
  "Sports (Futsal/Gym/Olahraga)", "Transportasi (Bensin/KRL/Ojol)",
  "Kebutuhan Pokok (Kost/Groceries)", "Fashion (Baju Boxy/Thrifting/Skincare)", "Lainnya"
];

const INCOME_CATEGORIES = [
  "Gaji (Honor Aslab/Kerja)", "Project Freelance (Web/IT)",
  "Uang Saku / Ortu", "Bonus / Lainnya"
];

export default function DashboardPage() {
  const { data: session } = useSession(); 
  
  // STATE MANAGEMENT
  const [transactions, setTransactions] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]); 
  const [totalBalance, setTotalBalance] = useState(0); 
  const [totalAssetOnly, setTotalAssetOnly] = useState(0); 
  const [totalDebtOnly, setTotalDebtOnly] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0); 
  const [chartData, setChartData] = useState<any[]>([]); 

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState("");
  const [selectedWalletId, setSelectedWalletId] = useState<string>(""); 
  
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false); 
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const resTx = await fetch("/api/transactions", { cache: "no-store" });
      const txData = resTx.ok ? await resTx.json() : [];
      
      const resWallet = await fetch("/api/wallets", { cache: "no-store" });
      const walletData = resWallet.ok ? await resWallet.json() : [];

      if (Array.isArray(txData)) {
        setTransactions(txData);
        let expense = 0, income = 0;
        txData.forEach((tx: any) => { 
          if (tx.type === "expense") expense += tx.amount; 
          if (tx.type === "income") income += tx.amount; 
        });
        setTotalExpense(expense);
        setTotalIncome(income);

        const last7Days = Array.from({length: 7}, (_, i) => {
          const d = new Date(); d.setDate(d.getDate() - (6 - i)); 
          return d.toISOString().split('T')[0];
        });

        const dynamicChart = last7Days.map(dateStr => {
          const dayTxs = txData.filter(t => t.date.startsWith(dateStr));
          const dayIn = dayTxs.filter(t => t.type === 'income').reduce((acc, curr) => acc + curr.amount, 0);
          const dayOut = dayTxs.filter(t => t.type === 'expense').reduce((acc, curr) => acc + curr.amount, 0);
          return { day: new Date(dateStr).toLocaleDateString('id-ID', { weekday: 'short' }), in: dayIn, out: dayOut };
        });
        setChartData(dynamicChart);
      }

      if (Array.isArray(walletData)) {
        setWallets(walletData);
        if (walletData.length > 0 && !selectedWalletId) setSelectedWalletId(walletData[0].id);

        const assets = walletData.filter((w: any) => !['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc: number, curr: any) => acc + curr.balance, 0);
        const debts = walletData.filter((w: any) => ['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc: number, curr: any) => acc + curr.balance, 0);
        setTotalAssetOnly(assets); setTotalDebtOnly(debts); setTotalBalance(assets - debts); 
      }
    } catch (error) { console.error("Gagal narik data:", error); }
  };

  useEffect(() => {
    setDate(new Date().toISOString().split('T')[0]);
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const firstName = session?.user?.name ? session.user.name.split(" ")[0] : "Bosku";

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, ""); 
    if (!rawValue) { setAmount(""); return; }
    setAmount(new Intl.NumberFormat("id-ID").format(Number(rawValue)));
  };

  const handleTypeChange = (type: "expense" | "income") => {
    setTxType(type);
    setCategory(type === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
    setIsCategoryOpen(false);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setIsCategoryOpen(false);
    setIsWalletOpen(false);
    setEditingTxId(null);
    setAmount(""); setTitle("");
    setDate(new Date().toISOString().split('T')[0]);
  };

  const handleEditClick = (tx: any) => {
    setEditingTxId(tx.id);
    setTxType(tx.type);
    setAmount(new Intl.NumberFormat("id-ID").format(tx.amount));
    setTitle(tx.title);
    setCategory(tx.category);
    setDate(new Date(tx.date).toISOString().split('T')[0]);
    setSelectedWalletId(tx.walletId);
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTxId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${deleteTxId}`, { method: "DELETE" });
      if (res.ok) {
        setDeleteTxId(null);
        fetchData(); 
      } else {
        alert("Gagal ngapus data bos!");
      }
    } catch (error) {
      alert("Server ngambek.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !title || !selectedWalletId) return alert("Isi data yang bener bos, jangan ada yang kosong!");
    
    setIsSubmitting(true);
    const rawAmount = parseInt(amount.replace(/\./g, ""), 10);
    
    const method = editingTxId ? "PUT" : "POST";
    const url = editingTxId ? `/api/transactions/${editingTxId}` : "/api/transactions";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          walletId: selectedWalletId, type: txType, amount: rawAmount, 
          title: title, category: category, date: date 
        })
      });

      if (res.ok) {
        handleCloseModal();
        fetchData(); 
      } else {
        alert("Gagal nyimpen bos!");
      }
    } catch (error) { alert("Server ngambek."); } finally { setIsSubmitting(false); }
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);

  const getSelectedWalletName = () => {
    const wallet = wallets.find(w => w.id === selectedWalletId);
    if (!wallet) return "Pilih Sarang Duit";
    const isDebt = ['Paylater', 'Kartu Kredit'].includes(wallet.type);
    return `${wallet.name} (${isDebt ? 'Tagihan: ' : ''}${formatRupiah(wallet.balance)})`;
  };

  const debtWallets = wallets.filter(w => ['Paylater', 'Kartu Kredit'].includes(w.type) && w.balance > 0);
  const maxChartValue = Math.max(...chartData.map(d => Math.max(d.in, d.out))) || 1;

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white overflow-hidden font-sans relative [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <Sidebar />

      <main className="flex-1 flex flex-col h-screen overflow-y-auto relative pb-20 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-white/[0.02] blur-[150px] pointer-events-none -z-10" />

        <header className="h-28 flex items-center justify-between px-6 lg:px-10 border-b border-white/5 sticky top-0 bg-[#050505]/80 backdrop-blur-xl z-20">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-3xl md:text-4xl font-serif text-zinc-100 tracking-tight drop-shadow-sm">
              Halo, <span className="text-zinc-500 italic">{firstName}.</span>
            </h1>
            <p className="text-[10px] md:text-[11px] font-mono text-zinc-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
              Overview Finansial Lu Hari Ini
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={() => setIsModalOpen(true)} className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black hover:bg-zinc-200 hover:scale-105 active:scale-95 transition-all text-xs font-bold uppercase tracking-widest shadow-[0_0_20px_rgba(255,255,255,0.1)]">
              <Plus size={16} /> Catat
            </button>
          </div>
        </header>

        <div className="p-6 lg:p-10 flex flex-col gap-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 relative overflow-hidden flex flex-col justify-between shadow-xl">
              <div className="flex justify-between items-start mb-8">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Sisa Kekayaan (Aset - Beban)</span>
                <Wallet size={16} className="text-zinc-600" />
              </div>
              <div>
                <h2 className={cn("text-4xl md:text-5xl font-serif tracking-tight mb-3", totalBalance < 0 ? "text-red-400" : "text-white")}>
                  {formatRupiah(totalBalance)}
                </h2>
                <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest bg-black/50 p-2 rounded-lg border border-white/5">
                  <span className="text-emerald-500">ASET: {formatRupiah(totalAssetOnly)}</span>
                  <span className="text-zinc-600">|</span>
                  <span className="text-red-500">BEBAN: {formatRupiah(totalDebtOnly)}</span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 relative overflow-hidden flex flex-col justify-between shadow-xl">
              <div className="flex justify-between items-start mb-8">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Pengeluaran Tersimpan</span>
                <Activity size={16} className="text-zinc-600" />
              </div>
              <div>
                <h2 className="text-4xl md:text-5xl font-serif text-zinc-300 tracking-tight mb-3">{formatRupiah(totalExpense)}</h2>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-zinc-500 font-light">Total pengeluaran tercatat lu</span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-black border border-white/10 relative overflow-hidden shadow-xl group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-zinc-500/10 blur-[50px] pointer-events-none transition-all" />
              <div className="flex items-center gap-2 mb-5">
                <Flame size={16} className="text-zinc-500" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">Savage Insight</span>
              </div>
              <p className="text-sm md:text-base text-zinc-400 leading-relaxed font-light mb-5">
                {totalDebtOnly > totalAssetOnly 
                  ? `"Buset, beban hidup lu lebih gede dari aset. Mending kurangi nongkrong dan lunasi Paylater dulu bos!"` 
                  : `"Gw pantau lu baru nyatet ${transactions.length} transaksi. Jangan cuma nyatet awal-awal doang ya, konsisten!"`}
              </p>
            </div>
          </div>

          {debtWallets.length > 0 && (
            <div className="flex flex-col gap-4 mt-2">
              <div className="flex items-center gap-2">
                <Bell size={18} className="text-red-500 animate-pulse" />
                <h3 className="text-lg font-serif text-zinc-200">Pengingat Tagihan Horor</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {debtWallets.map(w => (
                  <div key={w.id} className="p-5 rounded-2xl bg-gradient-to-br from-red-500/10 to-[#050505] border border-red-500/20 relative overflow-hidden group">
                    <div className="absolute -top-10 -right-10 w-24 h-24 bg-red-500/20 blur-[30px] rounded-full group-hover:scale-150 transition-transform duration-700" />
                    <div className="flex justify-between items-center relative z-10">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-mono text-red-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Calendar size={10} /> Jatuh Tempo: Tgl {w.dueDate || '???'}
                        </span>
                        <h4 className="text-base font-medium text-white">{w.name}</h4>
                      </div>
                      <span className="text-xl font-serif text-red-400 drop-shadow-[0_0_10px_rgba(248,113,113,0.3)]">
                        {formatRupiah(w.balance)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-2">
            
            <div className="lg:col-span-2 p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col max-h-[450px]">
              <div className="flex items-center justify-between mb-6 shrink-0">
                <h3 className="text-lg font-serif text-white">Transaksi Terakhir</h3>
                <span className="text-[10px] bg-white/5 px-3 py-1 rounded-full text-zinc-500 font-mono">{transactions.length} Total</span>
              </div>

              {transactions.length === 0 ? (
                <div className="w-full py-12 flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-2xl flex-1">
                  <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
                    <Wallet className="w-5 h-5 text-zinc-600" />
                  </div>
                  <h3 className="text-sm text-zinc-300 mb-1 font-medium">Belum ada transaksi</h3>
                </div>
              ) : (
                <div className="flex flex-col gap-2 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] flex-1">
                   {transactions.map((tx: any) => (
                      <div key={tx.id} className="relative flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/5 transition-colors group border border-transparent hover:border-white/5 shrink-0 overflow-hidden">
                        
                        <div className="flex items-center gap-4">
                          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", tx.type === 'income' ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400")}>
                            {tx.type === 'income' ? <Briefcase size={18} /> : <Activity size={18} />}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-zinc-200">{tx.title}</span>
                            <span className="text-[10px] font-mono text-zinc-500">
                              {new Date(tx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} • {tx.wallet?.name || 'Dompet'}
                            </span>
                          </div>
                        </div>
                        
                        {/* ============================================================== */}
                        {/* PERBAIKAN: Angka Nominal digeser LEBIH JAUH (-translate-x-[90px]) */}
                        {/* ============================================================== */}
                        <span className={cn("text-sm font-mono shrink-0 transition-transform duration-300 group-hover:-translate-x-[90px]", tx.type === 'income' ? "text-emerald-400" : "text-zinc-400")}>
                          {tx.type === 'income' ? "+" : "-"} {formatRupiah(tx.amount)}
                        </span>
                        
                        {/* ============================================================== */}
                        {/* PERBAIKAN: Icon Action ditaruh di sisi kanan dengan gap lebih lega */}
                        {/* ============================================================== */}
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2 opacity-0 translate-x-4 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-300">
                          <button onClick={(e) => { e.stopPropagation(); handleEditClick(tx); }} className="p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors shadow-lg">
                            <Edit2 size={14} />
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); setDeleteTxId(tx.id); }} className="p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/20 transition-colors shadow-lg">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                   ))}
                </div>
              )}
            </div>

            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-between shadow-xl min-h-[350px]">
              <div>
                <h3 className="text-lg font-serif text-white mb-1">Arus Kas (7 Hari)</h3>
                <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-6">In vs Out Harian</p>
              </div>
              <div className="flex-1 flex items-end gap-1.5 h-40 mb-6 border-b border-white/5 pb-2">
                {chartData.map((d, i) => (
                  <div key={i} className="flex-1 flex items-end justify-center gap-1 group relative h-full">
                    <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity bg-black border border-white/10 text-[9px] p-2 rounded z-10 font-mono whitespace-nowrap pointer-events-none text-center shadow-xl">
                      <span className="text-white block mb-1">{d.day}</span>
                      <span className="text-emerald-400">In: {formatRupiah(d.in)}</span><br/>
                      <span className="text-red-400">Out: {formatRupiah(d.out)}</span>
                    </div>
                    <div className="w-full bg-red-500/30 rounded-t-sm transition-all group-hover:bg-red-500" style={{ height: `${(d.out / maxChartValue) * 100}%`, minHeight: d.out > 0 ? '4px' : '2px' }} />
                    <div className="w-full bg-emerald-500/30 rounded-t-sm transition-all group-hover:bg-emerald-500" style={{ height: `${(d.in / maxChartValue) * 100}%`, minHeight: d.in > 0 ? '4px' : '2px' }} />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-red-500/10 flex items-center justify-center"><ArrowDownRight size={12} className="text-red-400" /></div>
                  <div className="flex flex-col">
                    <span className="text-[9px] text-zinc-500 uppercase tracking-widest">Keluar</span>
                    <span className="text-xs text-zinc-300 font-mono">{formatRupiah(totalExpense)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex flex-col text-right">
                    <span className="text-[9px] text-zinc-500 uppercase tracking-widest">Masuk</span>
                    <span className="text-xs text-zinc-300 font-mono">{formatRupiah(totalIncome)}</span>
                  </div>
                  <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center"><ArrowUpRight size={12} className="text-emerald-400" /></div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* --- MODAL INPUT / EDIT TRANSAKSI --- */}
      <div className={cn("fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-500 backdrop-blur-md", isModalOpen ? "opacity-100 bg-black/80 pointer-events-auto" : "opacity-0 pointer-events-none")}>
        {(isCategoryOpen || isWalletOpen) && <div className="absolute inset-0 z-40" onClick={() => { setIsCategoryOpen(false); setIsWalletOpen(false); }} />}
        
        <div className={cn("w-full max-w-[28rem] bg-[#0a0a0a] border border-white/10 rounded-[2rem] p-6 md:p-8 shadow-[0_0_50px_rgba(0,0,0,0.8)] transition-all duration-500 flex flex-col gap-6 relative overflow-visible z-50", isModalOpen ? "translate-y-0 scale-100" : "translate-y-12 scale-95")}>
          
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-xl font-serif text-white tracking-tight">{editingTxId ? "Edit Transaksi" : "Catat Transaksi"}</h2>
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                {editingTxId ? "Ubah data catatan lu" : "Input catatan kas lu"}
              </span>
            </div>
            <button onClick={handleCloseModal} className="p-2 rounded-full border border-white/5 bg-zinc-900 text-zinc-400 hover:text-white transition-colors">
              <X size={16} />
            </button>
          </div>
          
          <form onSubmit={handleSaveTransaction} className="flex flex-col gap-6">
            <div className="grid grid-cols-2 bg-zinc-900/60 p-1.5 rounded-full border border-white/5 relative">
              <button type="button" onClick={() => handleTypeChange("expense")} className={cn("flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all relative z-10", txType === "expense" ? "bg-red-500/10 text-red-400 border border-red-500/20 shadow-md" : "text-zinc-500 hover:text-white")}>
                <ArrowUpCircle size={14} /> Pengeluaran
              </button>
              <button type="button" onClick={() => handleTypeChange("income")} className={cn("flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all relative z-10", txType === "income" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-md" : "text-zinc-500 hover:text-white")}>
                <ArrowDownCircle size={14} /> Pemasukan
              </button>
            </div>

            <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
              <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Nominal Uang (Rp)</label>
              <div className="flex items-center gap-3">
                <span className="text-xl font-serif text-zinc-400">Rp</span>
                <input type="text" required placeholder="50.000" value={amount} onChange={handleAmountChange} className="w-full bg-transparent text-2xl font-mono text-white outline-none placeholder:text-zinc-800" />
              </div>
            </div>

            <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
              <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Nama / Judul Transaksi</label>
              <div className="flex items-center gap-3">
                <Tag size={16} className="text-zinc-600 shrink-0" />
                <input type="text" required placeholder={txType === 'expense' ? "Makan ... / Futsal..." : "Bayar Tagihan..."} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700" />
              </div>
            </div>

            <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 relative z-[60]">
              <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Pilih Dompet / Tagihan</label>
              <div className="flex items-center justify-between cursor-pointer group" onClick={() => {setIsWalletOpen(!isWalletOpen); setIsCategoryOpen(false);}}>
                <div className="flex items-center gap-3 py-1">
                  <CreditCard size={16} className="text-zinc-600 group-hover:text-white" />
                  <span className={cn("text-sm", !selectedWalletId ? "text-zinc-600" : "text-white")}>{getSelectedWalletName()}</span>
                </div>
                <ChevronDown size={14} className={cn("text-zinc-500 transition-transform", isWalletOpen && "rotate-180")} />
              </div>
              {isWalletOpen && (
                <div className="absolute top-[110%] left-0 w-full bg-[#121212] border border-zinc-800 rounded-xl shadow-2xl overflow-y-auto max-h-[160px] py-1 z-50 scrollbar-thin">
                  {wallets.length === 0 ? (
                    <div className="p-4 text-xs text-zinc-500 text-center">Belum ada dompet bos, bikin di menu Dompet dulu!</div>
                  ) : (
                    wallets.map(w => (
                      <button key={w.id} type="button" onClick={() => { setSelectedWalletId(w.id); setIsWalletOpen(false); }} className={cn("w-full text-left px-4 py-3 text-xs transition-colors flex justify-between", selectedWalletId === w.id ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white")}>
                        <span>{w.name}</span> <span className="font-mono">{formatRupiah(w.balance)}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Tanggal</label>
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-zinc-600" />
                  <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark]" />
                </div>
              </div>

              <div className="flex flex-col gap-2 border-b border-zinc-800 pb-2 relative z-50">
                <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Kategori</label>
                <div className="flex items-center justify-between cursor-pointer group" onClick={() => {setIsCategoryOpen(!isCategoryOpen); setIsWalletOpen(false);}}>
                  <div className="flex items-center gap-2 py-1">
                    <LayoutGrid size={16} className="text-zinc-600 group-hover:text-white" />
                    <span className="text-xs text-white truncate max-w-[90px]">{category}</span>
                  </div>
                  <ChevronDown size={14} className={cn("text-zinc-500 transition-transform", isCategoryOpen && "rotate-180")} />
                </div>
                {isCategoryOpen && (
                  <div className="absolute top-[110%] left-0 w-[150%] md:w-[120%] bg-[#121212] border border-zinc-800 rounded-xl shadow-2xl overflow-y-auto max-h-[160px] py-1 z-50 scrollbar-thin">
                    {(txType === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(cat => (
                      <button key={cat} type="button" onClick={() => { setCategory(cat); setIsCategoryOpen(false); }} className={cn("w-full text-left px-4 py-3 text-xs transition-colors", category === cat ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white")}>
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting || wallets.length === 0} 
              className={cn(
                "w-full py-4 rounded-full text-black text-xs font-bold uppercase tracking-widest transition-all mt-4 shadow-xl active:scale-95",
                txType === "expense" ? "bg-white hover:bg-zinc-200" : "bg-emerald-400 hover:bg-emerald-300",
                (isSubmitting || wallets.length === 0) && "opacity-50 cursor-not-allowed"
              )}
            >
              {wallets.length === 0 ? "Bikin Dompet Dulu Bos!" : isSubmitting ? "Menyimpan..." : (editingTxId ? "Update Catatan" : "Simpan Catatan")}
            </button>
          </form>
        </div>
      </div>

      {/* --- MODAL HAPUS TRANSAKSI CUSTOM --- */}
      <div className={cn("fixed inset-0 z-[60] flex items-center justify-center p-4 transition-all duration-300 backdrop-blur-sm", deleteTxId ? "opacity-100 bg-black/80 pointer-events-auto" : "opacity-0 pointer-events-none")}>
        <div className={cn("w-full max-w-sm bg-[#0a0a0a] border border-white/10 rounded-[2rem] p-6 shadow-[0_0_50px_rgba(239,68,68,0.15)] transition-all duration-300 flex flex-col gap-5 relative", deleteTxId ? "translate-y-0 scale-100" : "translate-y-12 scale-95")}>
           <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mb-1 mx-auto border border-red-500/20">
              <AlertTriangle className="text-red-500" size={24} />
           </div>
           
           <div className="text-center">
              <h3 className="text-xl font-serif text-white mb-2">Hapus Catatan?</h3>
              <p className="text-xs text-zinc-400 font-light leading-relaxed px-2">
                Catatan ini bakal ilang permanen dan saldo dompet lu otomatis dikalkulasi balik seperti semula. Lanjutin?
              </p>
           </div>
           
           <div className="grid grid-cols-2 gap-3 mt-3">
              <button 
                onClick={() => setDeleteTxId(null)} 
                disabled={isDeleting}
                className="py-3.5 rounded-full text-xs font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 hover:bg-zinc-800 hover:text-white transition-colors border border-white/5 disabled:opacity-50"
              >
                 Batal
              </button>
              <button 
                onClick={confirmDelete} 
                disabled={isDeleting} 
                className="py-3.5 rounded-full text-xs font-bold uppercase tracking-widest text-white bg-red-500 hover:bg-red-600 transition-colors shadow-[0_0_15px_rgba(239,68,68,0.3)] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                 {isDeleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
           </div>
        </div>
      </div>

    </div>
  );
}