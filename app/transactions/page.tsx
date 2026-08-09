'use client';

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { WalletModal } from "@/components/modals/wallet-modal";
import { TransactionModal } from "@/components/modals/transaction-modal";
import { useDataUpdated } from "@/components/quick-add-provider";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowRightLeft, ArrowUpRight, ArrowDownRight, Search, 
  Calendar, Wallet, Briefcase, Activity, Inbox, Plus, 
  ChevronDown, X, Loader2, Pencil, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getLocalDateKey, getLocalMonthKey, getLocalWeekKey } from "@/lib/utils";

type TimeFilter = 'Daily' | 'Weekly' | 'Monthly' | 'All';
const FILTERS: TimeFilter[] = ['Daily', 'Weekly', 'Monthly', 'All'];

const TYPE_TABS = [
  { id: 'all', label: 'All', icon: null },
  { id: 'income', label: 'Income', icon: <ArrowDownRight size={12} /> },
  { id: 'expense', label: 'Expense', icon: <ArrowUpRight size={12} /> },
  { id: 'transfer', label: 'Transfer', icon: <ArrowRightLeft size={12} /> }
] as const;

export default function TransactionsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  
  const [transactions, setTransactions] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(4);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "income" | "expense" | "transfer">("all");
  
  const [activeFilter, setActiveFilter] = useState<TimeFilter>('Daily');
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<string>(getLocalDateKey(today));
  const [selectedWeek, setSelectedWeek] = useState<string>(getLocalWeekKey(today));
  const [selectedMonth, setSelectedMonth] = useState<string>(getLocalMonthKey(today));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const resTx = await fetch("/api/transactions", { cache: "no-store" });
      if (resTx.ok) setTransactions(await resTx.json());
      
      const resWallet = await fetch("/api/wallets", { cache: "no-store" });
      if (resWallet.ok) {
        const walletData = await resWallet.json();
        setWallets(walletData);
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

  const filteredData = useMemo(() => {
    return transactions.filter(tx => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesSearch = tx.title.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q) || (tx.wallet?.name || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      const txDateObj = new Date(tx.date);
      const txDateStr = getLocalDateKey(txDateObj);

      if (activeFilter === 'Daily') return txDateStr === selectedDate;
      if (activeFilter === 'Weekly') {
        if (!selectedWeek) return true;
        return getLocalWeekKey(txDateObj) === selectedWeek;
      }
      if (activeFilter === 'Monthly') return txDateStr.startsWith(selectedMonth);
      return true;
    });
  }, [transactions, activeFilter, selectedDate, selectedMonth, selectedWeek, filterType, searchQuery]);

  useEffect(() => {
    setVisibleCount(4);
  }, [activeFilter, selectedDate, selectedWeek, selectedMonth, filterType, searchQuery]);

  const handleOpenNew = () => {
    setEditingId(null);
    setIsModalOpen(true);
  };

  const handleEdit = (tx: any) => {
    setEditingId(tx.id);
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
        alert("Failed to delete!");
      }
    } catch (error) {
      alert("Server error.");
    } finally {
      setIsDeleting(false);
    }
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);
  const displayedTxs = filteredData.slice(0, visibleCount);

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
              History <span className="text-zinc-500 italic">Transactions</span>
            </h1>
            <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-[0.2em]">
              Total {transactions.length} records
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-zinc-900 border border-white/5 focus-within:border-zinc-500 transition-colors">
              <Search size={14} className="text-zinc-500" />
              <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent text-xs text-white outline-none w-24 md:w-48 lg:w-64 placeholder:text-zinc-600" />
              {searchQuery && <button onClick={() => setSearchQuery("")} className="text-zinc-600 hover:text-zinc-400 transition-colors"><X size={12} /></button>}
            </div>
            <button onClick={handleOpenNew} className="hidden md:flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black hover:bg-zinc-200 hover:scale-105 active:scale-95 transition-all text-xs font-bold uppercase tracking-widest shadow-[0_0_20px_rgba(255,255,255,0.1)] shrink-0">
              <Plus size={16} /> New Record
            </button>
          </div>
        </header>
      </div>

      {/* --- CONTENT --- */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar hideLogo onCreateTransaction={handleOpenNew} onCreateWallet={() => setIsWalletModalOpen(true)} />

        <main className="flex-1 h-full overflow-y-auto relative pb-20 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-white/[0.01] blur-[150px] pointer-events-none -z-10" />

        <div className="p-4 md:p-6 lg:p-10 flex flex-col gap-6 md:gap-8">

          {/* FILTERS BAR */}
          <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
            {/* Type tabs */}
            <div className="flex gap-1 p-1 bg-zinc-900/50 rounded-xl border border-white/5 overflow-x-auto [&::-webkit-scrollbar]:hidden relative w-full md:w-auto">
              {TYPE_TABS.map(tab => (
                <button 
                  key={tab.id} onClick={() => setFilterType(tab.id as any)} 
                  className={cn("relative flex-1 md:flex-none px-3 md:px-4 py-2 rounded-lg text-[10px] md:text-[11px] font-bold transition-all font-mono uppercase tracking-wider flex items-center justify-center gap-1.5 whitespace-nowrap", filterType === tab.id ? "text-white" : "text-zinc-500 hover:text-zinc-300")}
                >
                  {filterType === tab.id && (
                    <motion.div layoutId="activeType" className="absolute inset-0 bg-white/10 rounded-lg border border-white/10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">{tab.icon} {tab.label}</span>
                </button>
              ))}
            </div>

            {/* Time filter + date */}
            <div className="flex items-center gap-2 flex-1 w-full md:w-auto">
              {/* Mobile: dropdown */}
              <div className="flex md:hidden items-center gap-2 flex-1">
                <div className="relative flex-1">
                  <select 
                    value={activeFilter} 
                    onChange={(e) => setActiveFilter(e.target.value as TimeFilter)}
                    className="w-full h-10 pl-3 pr-8 bg-[#0a0a0a] border border-white/5 rounded-full text-[11px] font-bold tracking-widest uppercase text-zinc-300 outline-none appearance-none cursor-pointer"
                  >
                    {FILTERS.map(f => <option key={f} value={f} className="bg-black">{f}</option>)}
                  </select>
                  <ChevronDown size={14} className="text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {activeFilter !== 'All' && (
                  <div className="flex items-center gap-2 bg-[#0a0a0a] border border-white/10 px-3 h-10 rounded-full shadow-sm min-w-0 flex-1">
                    <Calendar size={12} className="text-zinc-500 shrink-0" />
                    {activeFilter === 'Daily' && <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent w-full text-[10px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                    {activeFilter === 'Weekly' && <input type="week" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)} className="bg-transparent w-full text-[10px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                    {activeFilter === 'Monthly' && <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="bg-transparent w-full text-[10px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                  </div>
                )}
              </div>

              {/* Desktop: pills */}
              <div className="hidden md:flex items-center gap-2 flex-1">
                <div className="flex items-center p-1 h-[44px] bg-[#0a0a0a] border border-white/5 rounded-full shadow-sm relative">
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
                  "flex items-center gap-2 bg-[#0a0a0a] border px-4 h-[44px] rounded-full shadow-sm transition-all duration-300 min-w-[160px] shrink-0",
                  activeFilter === 'All' ? "opacity-0 pointer-events-none w-0 min-w-0 px-0 overflow-hidden border-transparent" : "border-white/10 hover:border-zinc-500"
                )}>
                  <Calendar size={14} className="text-zinc-500 shrink-0" />
                  {activeFilter === 'Daily' && <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent w-full text-[11px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                  {activeFilter === 'Weekly' && <input type="week" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)} className="bg-transparent w-full text-[11px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                  {activeFilter === 'Monthly' && <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="bg-transparent w-full text-[11px] font-mono text-zinc-300 outline-none [color-scheme:dark] cursor-pointer" />}
                </div>
              </div>
            </div>
          </div>

          {/* LIST TRANSAKSI */}
          {isLoading ? (
            <div className="w-full py-24 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 text-zinc-500 animate-spin mb-4" />
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Loading transactions...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full border border-dashed border-zinc-800 rounded-3xl py-24 flex flex-col items-center justify-center text-center bg-zinc-900/10 mt-4">
              <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4"><Inbox className="w-5 h-5 text-zinc-600" /></div>
              <h3 className="text-sm font-serif text-zinc-300 mb-1">No transactions found</h3>
              <p className="text-[11px] text-zinc-500 max-w-xs font-light">No transactions match this filter.</p>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-2 md:gap-2.5 mt-2">
              <AnimatePresence>
                {displayedTxs.map((tx) => (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    key={tx.id} 
                    onClick={() => { if (window.innerWidth >= 768) { handleEdit(tx); } else { setSelectedTx(tx); } }}
                    className="relative flex items-center justify-between py-3 px-3 md:px-4 bg-[#0a0a0a] border border-white/5 rounded-[1rem] hover:border-zinc-600 hover:bg-white/[0.03] active:bg-white/5 active:border-white/10 transition-all duration-300 group overflow-hidden cursor-pointer md:hover:-translate-y-0.5 md:hover:shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
                  >
                    <div aria-hidden className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
                      <div className={cn("absolute -top-12 -right-12 w-40 h-40 rounded-full blur-[70px]", tx.type === 'income' ? "bg-emerald-500/10" : tx.type === 'transfer' ? "bg-blue-500/10" : "bg-red-500/10")} />
                    </div>
                    <div className="relative z-[1] flex items-center gap-3 min-w-0 flex-1">
                      <div className={cn("w-9 h-9 md:w-10 md:h-10 rounded-lg flex items-center justify-center shrink-0 border transition-all duration-300 group-hover:scale-110 group-hover:border-white/20", tx.type === 'income' ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/10 group-hover:bg-emerald-500/10" : tx.type === 'transfer' ? "bg-blue-500/5 text-blue-400 border-blue-500/10 group-hover:bg-blue-500/10" : "bg-red-500/5 text-red-400 border-red-500/10 group-hover:bg-red-500/10")}>
                        {tx.type === 'income' ? <Briefcase size={16} /> : tx.type === 'transfer' ? <ArrowRightLeft size={16} /> : <Activity size={16} />}
                      </div>
                      
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-sm font-medium text-zinc-200 truncate">{tx.title}</span>
                        <div className="flex items-center gap-1.5 md:gap-2 text-[9px] text-zinc-500 font-mono mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-white/5 truncate max-w-[80px] md:max-w-[120px]">{tx.category}</span>
                          <span className="hidden md:flex items-center gap-1"><Wallet size={9}/> {tx.wallet?.name || 'Wallet'}</span>
                          <span className="flex items-center gap-1"><Calendar size={9} /> {new Date(tx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        </div>
                      </div>
                    </div>

                    <div className="relative z-[1] flex items-center gap-3 shrink-0 ml-2">
                      <span className={cn("text-sm font-mono font-bold tracking-tight shrink-0", tx.type === 'income' ? "text-emerald-400" : tx.type === 'transfer' ? "text-blue-400" : "text-zinc-300")}>
                        {tx.type === 'income' ? "+" : tx.type === 'transfer' ? "" : "-"} {formatRupiah(tx.amount)}
                      </span>

                      {/* Desktop: hover edit/delete */}
                      <div className="hidden md:flex items-center gap-1 opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                        <button onClick={(e) => { e.stopPropagation(); handleEdit(tx); }} className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-blue-400 transition-colors"><Pencil size={12}/></button>
                        <button onClick={(e) => { e.stopPropagation(); setDeleteTxId(tx.id); }} className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-red-400 transition-colors"><Trash2 size={12}/></button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {visibleCount < filteredData.length && (
                <button onClick={() => setVisibleCount(prev => prev + 4)} className="w-full mt-2 py-4 rounded-2xl border border-white/5 bg-zinc-900/50 text-xs font-mono text-zinc-500 uppercase tracking-widest hover:bg-zinc-900 hover:text-zinc-300 hover:border-white/10 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                  See More <span className="text-zinc-700">({filteredData.length - visibleCount} remaining)</span>
                </button>
              )}
            </div>
          )}
        </div>
      </main>
      </div>

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingId(null); }}
        onSaved={fetchData}
        editingTx={editingId ? transactions.find((t: any) => t.id === editingId) : null}
        deleteTxId={deleteTxId}
        transactions={transactions}
        onDeleteRequest={(id) => { setSelectedTx(null); setDeleteTxId(id); }}
        onDeleteConfirm={confirmDelete}
        onDeleteCancel={() => setDeleteTxId(null)}
        isDeleting={isDeleting}
        selectedTx={selectedTx}
        onSelectedTxChange={setSelectedTx}
        onEditFromSheet={(tx) => { setSelectedTx(null); setEditingId(tx.id); setIsModalOpen(true); }}
      />

      <WalletModal isOpen={isWalletModalOpen} onClose={() => setIsWalletModalOpen(false)} onSaved={fetchData} />

    </div>
  );
}
