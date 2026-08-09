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
  Wallet, Flame, Plus, Bell, Search, ArrowUpRight, ArrowDownRight,
  Briefcase, Activity, X, Edit2, Trash2, Loader2, ArrowRightLeft, Calendar, Info, ChevronRight
} from "lucide-react";
import { cn, getLocalDateKey } from "@/lib/utils";

export default function DashboardPage() {
  const { data: session } = useSession(); 
  const router = useRouter();
  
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
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(4);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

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
          return getLocalDateKey(d);
        });

        const dynamicChart = last7Days.map(dateStr => {
          const dayTxs = txData.filter(t => t.date && getLocalDateKey(new Date(t.date)) === dateStr);
          const dayIn = dayTxs.filter(t => t.type === 'income').reduce((acc, curr) => acc + curr.amount, 0);
          const dayOut = dayTxs.filter(t => t.type === 'expense').reduce((acc, curr) => acc + curr.amount, 0);
          return { day: new Date(dateStr).toLocaleDateString('id-ID', { weekday: 'short' }), in: dayIn, out: dayOut };
        });
        setChartData(dynamicChart);
      }

      if (Array.isArray(walletData)) {
        setWallets(walletData);

        const assets = walletData.filter((w: any) => !['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc: number, curr: any) => acc + curr.balance, 0);
        const debts = walletData.filter((w: any) => ['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc: number, curr: any) => acc + curr.balance, 0);
        setTotalAssetOnly(assets); setTotalDebtOnly(debts); setTotalBalance(assets - debts); 
      }
    } catch (error) { console.error("Failed to fetch data:", error); }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDataUpdated(fetchData);

  // Cleanup any leftover overlays from page transitions
  useEffect(() => {
    const overlays = document.querySelectorAll('[style*="z-index: 99999"]');
    overlays.forEach(el => {
      if (document.body.contains(el)) document.body.removeChild(el);
    });
  }, []);

  const firstName = session?.user?.name ? session.user.name.split(" ")[0] : "Buddy";

  const handleOpenNew = () => {
    setEditingTxId(null);
    setIsModalOpen(true);
  };

  const handleEditClick = (tx: any) => {
    setEditingTxId(tx.id);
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
        alert("Failed to delete data!");
      }
    } catch (error) {
      alert("Server error.");
    } finally {
      setIsDeleting(false);
    }
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);

  const debtWallets = wallets.filter(w => ['Paylater', 'Kartu Kredit'].includes(w.type) && w.balance > 0);
  const maxChartValue = Math.max(...chartData.map(d => Math.max(d.in, d.out))) || 1;
  const weekIn = chartData.reduce((s, d) => s + (Number(d.in) || 0), 0);
  const weekOut = chartData.reduce((s, d) => s + (Number(d.out) || 0), 0);
  const chartRangeLabel = (() => {
    const end = new Date();
    const start = new Date(); start.setDate(end.getDate() - 6);
    const fmt = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const endFull = end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${fmt(start)} – ${endFull}`;
  })();

  const healthScore = useMemo(() => {
    if (transactions.length === 0) {
      return { score: null as number | null, label: 'No Data', color: 'text-zinc-500', bg: 'bg-zinc-500/10 border-zinc-500/30', savingsRate: '—', ieRatio: '—', debtRatio: '—', runway: '—' };
    }
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;
    const ieRatio = totalExpense > 0 ? totalIncome / totalExpense : 99;
    const debtRatio = totalAssetOnly > 0 ? totalDebtOnly / totalAssetOnly : 0;
    const txDays = new Set<string>();
    transactions.forEach((tx: any) => { if (tx.date) txDays.add(getLocalDateKey(new Date(tx.date))); });
    const daysCount = Math.max(txDays.size, 1);
    const avgDailyExp = totalExpense / daysCount;
    const runway = avgDailyExp > 0 ? Math.floor((totalAssetOnly - totalDebtOnly) / avgDailyExp) : 999;
    let score = 100;
    if (savingsRate < 20) score -= Math.max(0, (20 - savingsRate) * 1.5);
    if (ieRatio < 1.5) score -= Math.max(0, (1.5 - ieRatio) * 30);
    if (debtRatio > 0.3) score -= Math.max(0, (debtRatio - 0.3) * 40);
    if (runway < 90) score -= Math.max(0, (90 - runway) * 0.3);
    if (runway < 30) score -= 10;
    const final = Math.round(Math.max(0, Math.min(100, score)));
    let label = 'Excellent', color = 'text-emerald-400', bg = 'bg-emerald-500/10 border-emerald-500/30';
    if (final < 80) { label = 'Good'; color = 'text-sky-400'; bg = 'bg-sky-500/10 border-sky-500/30'; }
    if (final < 60) { label = 'Fair'; color = 'text-amber-400'; bg = 'bg-amber-500/10 border-amber-500/30'; }
    if (final < 40) { label = 'Needs Work'; color = 'text-red-400'; bg = 'bg-red-500/10 border-red-500/30'; }
    const debtPct = (debtRatio * 100);
    return { score: final, label, color, bg, savingsRate: savingsRate.toFixed(1), ieRatio: ieRatio.toFixed(2), debtRatio: debtPct.toFixed(1), runway: runway > 999 ? '∞' : `${runway}d` };
  }, [transactions, totalIncome, totalExpense, totalAssetOnly, totalDebtOnly]);

  const quickStats = useMemo(() => {
    let highestAmt = 0;
    const daySpend: Record<string, number[]> = { Sun: [], Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [] };
    const catMap: Record<string, number> = {};
    const dates = new Set<string>();
    let hasExpense = false;
    transactions.forEach((tx: any) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'expense') {
        hasExpense = true;
        const d = new Date(tx.date);
        daySpend[d.toLocaleDateString('en-US', { weekday: 'short' })]?.push(amt);
        catMap[tx.category] = (catMap[tx.category] || 0) + amt;
        if (amt > highestAmt) highestAmt = amt;
      }
      if (tx.date) dates.add(getLocalDateKey(new Date(tx.date)));
    });
    const sortedDates = [...dates].sort();
    let cur = 1, maxStr = sortedDates.length > 0 ? 1 : 0;
    for (let i = 1; i < sortedDates.length; i++) {
      const diff = (new Date(sortedDates[i]).getTime() - new Date(sortedDates[i-1]).getTime()) / 86400000;
      if (diff === 1) { cur++; maxStr = Math.max(maxStr, cur); }
      else cur = 1;
    }
    const bestDay = hasExpense
      ? Object.entries(daySpend).filter(([, vals]) => vals.length > 0).map(([day, vals]) => ({ day, avg: vals.reduce((a, b) => a + b, 0) / vals.length })).sort((a, b) => a.avg - b.avg)[0]
      : undefined;
    const topCat = Object.entries(catMap).sort((a, b) => b[1] - a[1])[0];
    const daysCount = Math.max(dates.size, 1);
    const avgDaily = totalExpense / daysCount;
    return {
      bestDay: bestDay?.day || '-', avgDaily,
      topCat: topCat?.[0] || '-', topCatPct: totalExpense > 0 && topCat ? Math.round((topCat[1] / totalExpense) * 100) : 0,
      highestAmt, maxStreak: maxStr
    };
  }, [transactions, totalExpense]);

  const calendarData = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 27);
    const dow = start.getDay();
    start.setDate(start.getDate() + (dow === 0 ? -6 : 1 - dow));
    const spendMap: Record<string, number> = {};
    transactions.forEach((tx: any) => {
      if (tx.type === 'expense' && tx.date) {
        const key = getLocalDateKey(new Date(tx.date));
        spendMap[key] = (spendMap[key] || 0) + (Number(tx.amount) || 0);
      }
    });
    type CalDay = { date: string; day: number; amount: number; intensity: number };
    const days: CalDay[] = [];
    let maxAmt = 0;
    for (let i = 0; i < 35; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const key = getLocalDateKey(d);
      const amt = spendMap[key] || 0;
      if (amt > maxAmt) maxAmt = amt;
      days.push({ date: key, day: d.getDate(), amount: amt, intensity: 0 });
    }
    days.forEach(d => { d.intensity = maxAmt > 0 ? d.amount / maxAmt : 0; });
    const weeks: CalDay[][] = [];
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
    return { weeks, weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
  }, [transactions]);

  const filteredTransactions = transactions.filter(tx => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      tx.title?.toLowerCase().includes(q) ||
      tx.category?.toLowerCase().includes(q) ||
      tx.wallet?.name?.toLowerCase().includes(q) ||
      tx.amount?.toString().includes(q)
    );
  });

  const selectedDayExpenses = useMemo(() => {
    if (!selectedDay) return [];
    return transactions.filter(tx =>
      tx.type === 'expense' && tx.date && getLocalDateKey(new Date(tx.date)) === selectedDay
    );
  }, [selectedDay, transactions]);

  return (
    <div className="flex h-[100dvh] w-full bg-[#050505] text-white overflow-hidden font-sans relative flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      
      {/* --- TOP BAR: full-width, single continuous border-b --- */}
      <div className="flex shrink-0 border-b border-white/5 z-30">
        <div className="hidden md:flex w-64 h-28 items-center px-8 bg-[#050505] border-r border-white/5">
          <h1 className="text-2xl font-serif tracking-widest text-white">
            SAKUIN<span className="text-emerald-500">.</span>
          </h1>
        </div>
        <header className="flex-1 h-20 md:h-28 flex items-center justify-between px-4 md:px-6 lg:px-10 bg-[#050505]">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl md:text-4xl font-serif text-white tracking-tight">
              Hey, <span className="text-zinc-400 italic">{firstName}</span><span className="text-emerald-500">.</span>
            </h1>
            <div className="flex items-center gap-3">
              <div className="w-8 h-px bg-zinc-700" />
              <p className="text-[10px] md:text-[11px] font-mono text-zinc-500 uppercase tracking-[0.25em]">
                {new Date().toLocaleDateString('en-US', { weekday: 'long' })} &middot; {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={handleOpenNew} className="flex items-center gap-2 px-5 md:px-6 py-2.5 rounded-full bg-white text-black hover:bg-zinc-200 hover:scale-105 active:scale-95 transition-all text-xs font-bold uppercase tracking-widest shadow-[0_0_20px_rgba(255,255,255,0.1)]">
              <Plus size={16} /> <span className="hidden sm:inline">Record</span>
            </button>
          </div>
        </header>
      </div>

      {/* --- CONTENT AREA: sidebar nav + dashboard content --- */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar hideLogo onCreateTransaction={handleOpenNew} onCreateWallet={() => setIsWalletModalOpen(true)} />

        <main className="flex-1 h-full overflow-y-auto relative pb-20 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="absolute top-0 right-0 w-[600px] h-[400px] bg-white/[0.015] blur-[200px] pointer-events-none -z-10" />

          <div className="p-6 lg:p-10 flex flex-col gap-10">
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="p-7 rounded-3xl bg-gradient-to-br from-[#0a0a0a] via-[#0a0a0a] to-[#080808] border border-white/5 relative overflow-hidden flex flex-col justify-between shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="absolute inset-0 pointer-events-none opacity-60" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)", backgroundSize: "18px 18px" }} />
              <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/[0.05] blur-[80px] pointer-events-none rounded-full z-0" />
              <div className="flex justify-between items-start mb-6 relative z-10">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">Net Worth</span>
                <Wallet size={14} className="text-zinc-600" />
              </div>
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h2 className={cn("text-3xl md:text-4xl lg:text-4xl font-serif tracking-tight", totalBalance < 0 ? "text-red-400" : "text-white drop-shadow-[0_0_24px_rgba(16,185,129,0.2)]")}>
                    {formatRupiah(totalBalance)}
                  </h2>
                  {totalAssetOnly + totalDebtOnly > 0 && (() => {
                    const total = totalAssetOnly + totalDebtOnly;
                    const assetsPct = (totalAssetOnly / total) * 100;
                    return (
                      <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0">
                        <circle cx="22" cy="22" r="18" fill="none" stroke="white" strokeOpacity="0.06" strokeWidth="4" />
                        <circle cx="22" cy="22" r="18" fill="none" stroke="#10b981" strokeOpacity="0.8" strokeWidth="4"
                          strokeDasharray={`${(assetsPct / 100) * 113} ${((100 - assetsPct) / 100) * 113}`}
                          strokeLinecap="round" transform="rotate(-90 22 22)" />
                        {assetsPct < 100 && (
                          <circle cx="22" cy="22" r="18" fill="none" stroke="#ef4444" strokeOpacity="0.6" strokeWidth="4"
                            strokeDasharray={`${((100 - assetsPct) / 100) * 113} ${(assetsPct / 100) * 113}`}
                            strokeDashoffset={`-${(assetsPct / 100) * 113}`}
                            strokeLinecap="round" transform="rotate(-90 22 22)" />
                        )}
                      </svg>
                    );
                  })()}
                </div>
                <div className="w-full h-px bg-white/5 mb-4" />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[9px] md:text-[10px] font-mono uppercase tracking-[0.15em]">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]" />
                    <span className="text-zinc-400">Assets</span>
                    <span className="text-emerald-400">{formatRupiah(totalAssetOnly)}</span>
                  </div>
                  <span className="text-zinc-700">&middot;</span>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.6)]" />
                    <span className="text-zinc-400">Debts</span>
                    <span className="text-red-400">{formatRupiah(totalDebtOnly)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-7 rounded-3xl bg-[#0a0a0a] border border-white/5 relative overflow-hidden flex flex-col justify-between shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="absolute top-0 right-0 w-48 h-48 bg-red-500/[0.02] blur-[80px] pointer-events-none rounded-full z-0" />
              <div className="flex justify-between items-start mb-6 relative z-10">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">Total Expenses</span>
                <Activity size={14} className="text-zinc-600" />
              </div>
              <div className="relative z-10">
                <h2 className="text-2xl md:text-3xl lg:text-4xl font-serif text-zinc-200 tracking-tight mb-4">{formatRupiah(totalExpense)}</h2>
                <div className="w-full h-px bg-white/5 mb-4" />
                <div className="flex flex-col gap-2.5">
                  <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-red-500/60 to-red-400/40 transition-all duration-700" style={{ width: `${totalIncome > 0 ? Math.min((totalExpense / totalIncome) * 100, 100) : 0}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.15em]">
                    <span className="text-zinc-500">{transactions.filter(t => t.type === 'expense').length} transactions</span>
                    <span className="text-zinc-600">{totalIncome > 0 ? Math.round((totalExpense / totalIncome) * 100) : 0}% of income</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-7 rounded-3xl bg-gradient-to-br from-[#0a0a0a] to-black border border-white/5 relative overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/[0.03] blur-[80px] pointer-events-none rounded-full" />
              <div className="flex items-center justify-between mb-1 relative z-10">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">Health Score</span>
                <Activity size={14} className="text-zinc-600" />
              </div>
              <p className="text-[10px] font-mono text-zinc-600 mb-5 relative z-10">Your financial health score &middot; 0&ndash;100</p>

              <div className="flex items-center gap-5 relative z-10">
                <div className="relative w-20 h-20 shrink-0">
                  <svg className={cn("w-20 h-20 -rotate-90", healthScore.color)} style={{ filter: "drop-shadow(0 0 5px currentColor)" }} viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15.5" fill="none" stroke="white" strokeOpacity="0.05" strokeWidth="3" />
                    {healthScore.score !== null && (
                      <defs>
                        <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor={healthScore.score >= 60 ? "#34d399" : healthScore.score >= 40 ? "#fbbf24" : "#f87171"} />
                          <stop offset="100%" stopColor={healthScore.score >= 80 ? "#10b981" : healthScore.score >= 60 ? "#38bdf8" : healthScore.score >= 40 ? "#f59e0b" : "#ef4444"} />
                        </linearGradient>
                      </defs>
                    )}
                    <circle cx="18" cy="18" r="15.5" fill="none" stroke={healthScore.score === null ? "currentColor" : "url(#healthGrad)"} strokeOpacity="0.85" strokeWidth="3"
                      strokeDasharray={`${((healthScore.score ?? 0) / 100) * 97.4} ${(1 - (healthScore.score ?? 0) / 100) * 97.4}`}
                      strokeLinecap="round" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className={`text-lg font-serif font-bold ${healthScore.color}`}>{healthScore.score ?? "—"}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 min-w-0">
                  <span className={`text-[10px] font-mono font-bold px-2 py-1 rounded-md border w-fit ${healthScore.bg}`}>{healthScore.label}</span>
                  {healthScore.score === null ? (
                    <span className="text-[10px] font-mono text-zinc-500 leading-relaxed">No data yet. Track transactions to unlock your score.</span>
                  ) : (
                    <span className={cn("text-[10px] md:text-[11px] font-mono leading-relaxed", 
                      healthScore.score >= 80 ? "text-emerald-400" :
                      healthScore.score >= 60 ? "text-sky-400" :
                      healthScore.score >= 40 ? "text-amber-400" : "text-red-400")}>
                      {healthScore.score >= 80
                        ? "Your finances are healthy! Savings, spending, and debt are under control."
                        : healthScore.score >= 60
                          ? "Pretty solid. Boost savings or cut debt to get closer to ideal."
                          : healthScore.score >= 40
                            ? "Needs attention. Debt & spending are starting to weigh on income."
                            : "Needs serious work. Priority: pay down debt & build an emergency fund."}
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full h-px bg-white/5 my-5 relative z-10" />
              <div className="grid grid-cols-2 gap-2 relative z-10">
                {[
                  { label: 'Savings', value: healthScore.savingsRate === '—' ? '—' : `${healthScore.savingsRate}%`, hint: 'of income', pct: healthScore.savingsRate === '—' ? 0 : Math.max(0, Math.min(parseFloat(healthScore.savingsRate) || 0, 100)), bar: 'bg-emerald-500/70' },
                  { label: 'Emergency Fund', value: healthScore.runway === '—' ? '—' : healthScore.runway === '∞' ? 'Long' : `${healthScore.runway.replace('d', '')} days`, hint: 'can survive', pct: healthScore.runway === '—' || healthScore.runway === '∞' ? 0 : Math.max(0, Math.min(((parseFloat(healthScore.runway) || 0) / 365) * 100, 100)), bar: 'bg-sky-500/70' },
                  { label: 'Debt Load', value: healthScore.debtRatio === '—' ? '—' : `${healthScore.debtRatio}%`, hint: 'of total assets', pct: healthScore.debtRatio === '—' ? 0 : Math.max(0, Math.min(parseFloat(healthScore.debtRatio) || 0, 100)), bar: 'bg-red-500/70' },
                  { label: 'Income', value: healthScore.ieRatio === '—' ? '—' : `${healthScore.ieRatio}x`, hint: 'vs expenses', pct: healthScore.ieRatio === '—' ? 0 : Math.max(0, Math.min(((parseFloat(healthScore.ieRatio) || 0) / 3) * 100, 100)), bar: 'bg-amber-500/70' },
                ].map((item, i) => (
                  <div key={i} className="rounded-xl bg-white/[0.03] border border-white/5 px-2.5 py-2 hover:border-white/10 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest truncate">{item.label}</span>
                      <span className="text-[11px] font-mono font-bold text-zinc-200 shrink-0">{item.value}</span>
                    </div>
                    <div className="w-full h-0.5 bg-white/5 rounded-full overflow-hidden mt-1.5">
                      <div className={cn("h-full rounded-full", item.bar)} style={{ width: `${item.pct}%` }} />
                    </div>
                    <span className="text-[8px] font-mono text-zinc-600 block truncate mt-1">{item.hint}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-white/5 relative z-10 flex items-start gap-2">
                <Info size={11} className="text-zinc-500 mt-0.5 shrink-0" />
                <p className="text-[9px] font-mono text-zinc-500 leading-relaxed">
                  Score is based on 4 habits: savings, emergency fund, debt, and income vs expenses.
                </p>
              </div>
            </div>
          </div>

          {(() => {
            const items = [
              { icon: Activity, label: 'Best Day', value: quickStats.bestDay },
              { icon: ArrowDownRight, label: 'Avg Daily', value: formatRupiah(Math.round(quickStats.avgDaily)) },
              { icon: ArrowUpRight, label: 'Top Spend', value: `${quickStats.topCat} (${quickStats.topCatPct}%)` },
              { icon: Flame, label: 'Record Streak', value: quickStats.maxStreak > 0 ? `${quickStats.maxStreak}d` : '—' },
              { icon: ArrowUpRight, label: 'Biggest Tx', value: quickStats.highestAmt > 0 ? formatRupiah(quickStats.highestAmt) : '-' },
            ];
            return (
              <div className="flex overflow-x-auto flex-nowrap md:flex-wrap items-center gap-3 -mx-6 px-6 md:mx-0 md:px-0 pb-1 [&::-webkit-scrollbar]:hidden">
                {items.map((item, i) => (
                  <div key={i} className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0a0a0a]/80 border border-white/5 backdrop-blur-xl shrink-0 hover:border-white/10 transition-colors">
                    <item.icon size={12} className="text-zinc-500 shrink-0" />
                    <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">{item.label}</span>
                    <span className="text-xs font-mono font-bold text-zinc-300">{item.value}</span>
                  </div>
                ))}
              </div>
            );
          })()}

          {debtWallets.length > 0 && (
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-red-500/10 flex items-center justify-center">
                  <Bell size={12} className="text-red-500 animate-pulse" />
                </div>
                <h3 className="text-lg font-serif text-white">Debt Reminders</h3>
                <div className="flex-1 h-px bg-white/5" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {debtWallets.map(w => (
                  <div key={w.id} className="p-5 rounded-2xl bg-[#0a0a0a] border border-red-500/10 relative overflow-hidden group hover:border-red-500/20 transition-colors">
                    <div className="absolute top-0 right-0 w-20 h-20 bg-red-500/[0.04] blur-[30px] rounded-full group-hover:scale-150 transition-transform duration-700" />
                    <div className="flex flex-col gap-3 relative z-10">
                      <div className="flex justify-between items-center">
                        <h4 className="text-sm font-medium text-zinc-200">{w.name}</h4>
                        <span className="text-lg font-serif text-red-400">
                          {formatRupiah(w.balance)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.15em]">
                        <Calendar size={10} className="text-zinc-600" />
                        <span className="text-zinc-500">Due: {w.dueDate || 'Not set'}</span>
                      </div>
                      <div className="w-full h-1 bg-zinc-900 rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-red-500/50 to-red-400/30" style={{ width: '100%' }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            <div className="lg:col-span-2 p-7 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-[0_8px_32px_rgba(0,0,0,0.4)] flex flex-col max-h-[480px]">
              <div className="flex items-center justify-between mb-6 shrink-0">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-serif text-white">Recent Transactions</h3>
                  <div className="flex-1 h-px bg-white/5 hidden md:block" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-black border border-white/5 rounded-full px-3 py-1.5 focus-within:border-zinc-600 transition-colors">
                    <Search size={14} className="text-zinc-600 shrink-0" />
                    <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(4); }} className="w-28 bg-transparent text-[11px] text-white outline-none placeholder:text-zinc-700 font-mono" />
                    {searchQuery && <button onClick={() => { setSearchQuery(""); setVisibleCount(4); }} className="text-zinc-600 hover:text-zinc-400 transition-colors"><X size={12} /></button>}
                  </div>
                  <span className="hidden md:inline text-[10px] bg-white/5 px-3 py-1 rounded-full text-zinc-500 font-mono tracking-wider">{searchQuery ? `${filteredTransactions.length}/${transactions.length}` : `${transactions.length} Total`}</span>
                </div>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="w-full py-12 flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-2xl flex-1">
                  <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
                    <Search className="w-5 h-5 text-zinc-600" />
                  </div>
                  <h3 className="text-sm text-zinc-300 mb-1 font-medium">{searchQuery ? "No matching transactions" : "No transactions yet"}</h3>
                </div>
               ) : (
                <div className="flex flex-col overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] flex-1">
                   {filteredTransactions.slice(0, visibleCount).map((tx: any, idx: number) => (
                      <React.Fragment key={tx.id}>
                      <div 
                        onClick={() => { if (window.innerWidth >= 768) { handleEditClick(tx); } else { setSelectedTx(tx); } }}
                        className="relative flex items-center justify-between py-4 px-1 hover:bg-white/[0.03] hover:rounded-xl transition-all group shrink-0 cursor-pointer"
                      >
                        
                        <div className="flex items-center gap-3 md:gap-4 min-w-0 flex-1">
                          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border", tx.type === 'income' ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/10" : tx.type === 'transfer' ? "bg-blue-500/5 text-blue-400 border-blue-500/10" : "bg-red-500/5 text-red-400 border-red-500/10")}>
                            {tx.type === 'income' ? <Briefcase size={16} /> : tx.type === 'transfer' ? <ArrowRightLeft size={16} /> : <Activity size={16} />}
                          </div>
                          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                            <span className="text-sm font-medium text-zinc-200 truncate">{tx.title}</span>
                            <span className="text-[10px] font-mono text-zinc-600 truncate">
                              {new Date(tx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} &middot; {tx.wallet?.name || 'Wallet'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className={cn("text-sm font-mono shrink-0 md:group-hover:-translate-x-[90px] transition-transform duration-300", tx.type === 'income' ? "text-emerald-400" : tx.type === 'transfer' ? "text-blue-400" : "text-zinc-300")}>
                            {tx.type === 'income' ? "+" : tx.type === 'transfer' ? "" : "-"} {formatRupiah(tx.amount)}
                          </span>
                          <ChevronRight size={14} className="md:hidden text-zinc-600 shrink-0 -mr-1" />
                          
                          <div className="hidden md:flex items-center gap-1.5 opacity-0 translate-x-4 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-300">
                            <button onClick={(e) => { e.stopPropagation(); handleEditClick(tx); }} className="p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors shadow-lg">
                              <Edit2 size={14} />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); setDeleteTxId(tx.id); }} className="p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/20 transition-colors shadow-lg">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                      {idx < Math.min(visibleCount, filteredTransactions.length) - 1 && (
                        <div className="w-full h-px bg-white/[0.03] mx-1" />
                      )}
                      </React.Fragment>
                   ))}

                   {filteredTransactions.length > visibleCount && (
                     <button 
                       onClick={() => setVisibleCount(prev => prev + 4)}
                       className="w-full py-3 rounded-2xl border border-white/5 bg-zinc-900/50 text-xs font-mono text-zinc-500 uppercase tracking-widest hover:bg-zinc-900 hover:text-zinc-300 hover:border-white/10 transition-all active:scale-[0.98]"
                     >
                       See More ({filteredTransactions.length - visibleCount} remaining)
                     </button>
                   )}
                </div>
              )}
            </div>

            <div className="p-7 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-between shadow-[0_8px_32px_rgba(0,0,0,0.4)] min-h-[380px]">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-lg font-serif text-white">Cash Flow</h3>
                  <div className="flex-1 h-px bg-white/5" />
                </div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-600">Last 7 days &middot; Daily In vs Out</p>
              </div>
              <div className="flex-1 flex items-end gap-2 h-44 my-6 border-b border-white/5 pb-3">
                {chartData.map((d, i) => (
                  <div key={i} className="flex-1 flex items-end justify-center gap-[3px] group relative h-full">
                    <div className="absolute -top-14 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-[#0a0a0a] border border-white/10 text-[9px] p-2.5 rounded-xl z-10 font-mono whitespace-nowrap pointer-events-none text-center shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
                      <span className="text-zinc-300 block mb-1.5">{d.day}</span>
                      <span className="text-emerald-400 block">In: {formatRupiah(d.in)}</span>
                      <span className="text-red-400 block">Out: {formatRupiah(d.out)}</span>
                    </div>
                    <div className="w-full bg-gradient-to-t from-red-500/45 to-red-500/5 rounded-t-sm transition-all group-hover:from-red-500/80 group-hover:to-red-500/20 min-h-[3px]" style={{ height: `${(d.out / maxChartValue) * 100}%` }} />
                    <div className="w-full bg-gradient-to-t from-emerald-500/45 to-emerald-500/5 rounded-t-sm transition-all group-hover:from-emerald-500/80 group-hover:to-emerald-500/20 min-h-[3px]" style={{ height: `${(d.in / maxChartValue) * 100}%` }} />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-center gap-1.5 pb-2">
                <Calendar size={9} className="text-zinc-600 shrink-0" />
                <span className="text-[9px] font-mono uppercase tracking-widest text-zinc-500">{chartRangeLabel}</span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-400/60" />
                  <div className="flex flex-col">
                    <span className="text-[9px] text-zinc-600 uppercase tracking-[0.2em]">Out</span>
                    <span className="text-xs text-zinc-300 font-mono">{formatRupiah(weekOut)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="flex flex-col text-right">
                    <span className="text-[9px] text-zinc-600 uppercase tracking-[0.2em]">In</span>
                    <span className="text-xs text-zinc-300 font-mono">{formatRupiah(weekIn)}</span>
                  </div>
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/60" />
                </div>
              </div>
            </div>

          </div>

          {(() => {
            return (
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                    <Calendar size={12} className="text-zinc-400" />
                  </div>
                  <h3 className="text-lg font-serif text-white">Expense Calendar</h3>
                  <span className="text-[9px] font-mono text-zinc-600 tracking-wider">Daily Expense · Last 5 weeks</span>
                  <div className="flex-1 h-px bg-white/5" />
                </div>
                <div className="p-5 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 overflow-x-auto">
                  {!transactions.some((t: any) => t.type === 'expense') ? (
                    <div className="py-10 text-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Data</div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <div className="grid grid-cols-7 gap-1 md:gap-1.5 mb-2">
                        {calendarData.weekdays.map(day => (
                          <div key={day} className="text-center text-[7px] md:text-[8px] font-mono text-zinc-600 uppercase tracking-widest py-1">{day}</div>
                        ))}
                      </div>
                      {calendarData.weeks.map((week, wi) => (
                        <div key={wi} className="grid grid-cols-7 gap-1 md:gap-1.5">
                          {week.map((day) => (
                            <div key={day.date} className="group relative">
                              <div
                                onClick={() => setSelectedDay(day.date)}
                                role="button"
                                aria-label={`View expenses for ${day.date}`}
                                className={cn(
                                  "aspect-square rounded-lg border transition-all flex items-center justify-center cursor-pointer hover:ring-1 hover:ring-white/20 active:scale-95",
                                  day.date === getLocalDateKey(new Date()) && "ring-1 ring-white/40",
                                  day.amount > 0
                                    ? day.intensity >= 0.75 ? "bg-emerald-500/40 border-emerald-500/30 shadow-[0_0_6px_rgba(16,185,129,0.2)]" :
                                      day.intensity >= 0.5 ? "bg-emerald-500/25 border-emerald-500/20" :
                                      day.intensity >= 0.25 ? "bg-emerald-500/15 border-emerald-500/10" :
                                      "bg-emerald-500/8 border-emerald-500/5"
                                    : "bg-white/[0.02] border-white/5"
                                )}
                              >
                                <span className={cn("text-[8px] md:text-[9px] font-mono", day.amount > 0 ? "text-zinc-300" : "text-zinc-700")}>
                                  {day.day}
                                </span>
                              </div>
                              {day.amount > 0 && (
                                <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0a0a0a] border border-white/10 text-[9px] px-2 py-1 rounded-lg z-10 font-mono whitespace-nowrap pointer-events-none shadow-lg">
                                  <span className="text-zinc-500">Expense: </span><span className="text-red-400">{formatRupiah(day.amount)}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-4 pt-3 border-t border-white/5">
                    <span className="text-[8px] md:text-[9px] font-mono text-zinc-600 truncate">Period Total: {formatRupiah(calendarData.weeks.reduce((s, w) => s + w.reduce((a, d) => a + d.amount, 0), 0))}</span>
                    <div className="flex items-center gap-1.5 md:gap-2 text-[7px] md:text-[8px] font-mono text-zinc-600 shrink-0">
                      <span>Less</span>
                      <div className="w-3 h-3 md:w-4 md:h-4 rounded bg-white/[0.02] border border-white/5" />
                      <div className="w-3 h-3 md:w-4 md:h-4 rounded bg-emerald-500/8 border border-emerald-500/5" />
                      <div className="w-3 h-3 md:w-4 md:h-4 rounded bg-emerald-500/15 border border-emerald-500/10" />
                      <div className="w-3 h-3 md:w-4 md:h-4 rounded bg-emerald-500/25 border border-emerald-500/20" />
                      <div className="w-3 h-3 md:w-4 md:h-4 rounded bg-emerald-500/40 border border-emerald-500/30 shadow-[0_0_6px_rgba(16,185,129,0.2)]" />
                      <span>More</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        </div>
      </main>
      </div>

      <AnimatePresence>
        {selectedDay && (() => {
          const dayTx = selectedDayExpenses;
          const total = dayTx.reduce((s, t) => s + (Number(t.amount) || 0), 0);
          const dateLabel = new Date(selectedDay + "T00:00:00").toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
          return (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => setSelectedDay(null)}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[80]"
              />
              <motion.div
                initial={{ opacity: 0, y: 30, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 30, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 350, damping: 30 }}
                className="fixed inset-0 z-[81] flex items-end md:items-center justify-center p-0 md:p-6 pointer-events-none"
              >
                <div className="pointer-events-auto w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-t-3xl md:rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden max-h-[80vh] flex flex-col">
                  <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/5 shrink-0">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500">Day Details</span>
                      <h3 className="text-base font-serif text-white">{dateLabel}</h3>
                    </div>
                    <button onClick={() => setSelectedDay(null)} className="p-2 rounded-full bg-white/5 hover:bg-white/10 active:scale-95 transition-all shrink-0">
                      <X size={16} className="text-zinc-400" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 shrink-0">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-zinc-500">Total Expense</span>
                    <span className="text-lg font-serif text-red-400">{formatRupiah(total)}</span>
                  </div>

                  {dayTx.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 py-12">
                      <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                        <Calendar size={18} className="text-zinc-600" />
                      </div>
                      <p className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No expenses on this day</p>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto px-3 py-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                      {dayTx.map((tx: any, idx: number) => (
                        <React.Fragment key={tx.id}>
                          <div className="flex items-center gap-3 px-3 py-3 rounded-2xl hover:bg-white/[0.03] transition-colors">
                            <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/10 flex items-center justify-center text-red-400 shrink-0">
                              <Activity size={15} />
                            </div>
                            <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                              <span className="text-sm font-medium text-zinc-200 truncate">{tx.title}</span>
                              <span className="text-[10px] font-mono text-zinc-600 truncate">{tx.category || 'Expense'} &middot; {tx.wallet?.name || 'Wallet'}</span>
                            </div>
                            <span className="text-sm font-mono text-red-400 shrink-0">- {formatRupiah(tx.amount)}</span>
                          </div>
                          {idx < dayTx.length - 1 && (
                            <div className="w-full h-px bg-white/[0.03]" />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  )}

                  <div className="px-6 py-4 border-t border-white/5 flex items-center justify-between shrink-0">
                    <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">{dayTx.length} expense{dayTx.length === 1 ? "" : "s"}</span>
                    <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">Tap outside to close</span>
                  </div>
                </div>
              </motion.div>
            </>
          );
        })()}
      </AnimatePresence>

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingTxId(null); }}
        onSaved={fetchData}
        editingTx={editingTxId ? transactions.find((t: any) => t.id === editingTxId) : null}
        deleteTxId={deleteTxId}
        transactions={transactions}
        onDeleteRequest={(id) => { setSelectedTx(null); setDeleteTxId(id); }}
        onDeleteConfirm={confirmDelete}
        onDeleteCancel={() => setDeleteTxId(null)}
        isDeleting={isDeleting}
        selectedTx={selectedTx}
        onSelectedTxChange={setSelectedTx}
        onEditFromSheet={(tx) => { setSelectedTx(null); setEditingTxId(tx.id); setIsModalOpen(true); }}
      />

      <WalletModal isOpen={isWalletModalOpen} onClose={() => setIsWalletModalOpen(false)} onSaved={fetchData} />

    </div>
  );
}