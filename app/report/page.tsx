'use client';

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import {
  Activity, ArrowUpRight, ArrowDownRight, ArrowRightLeft, ShieldAlert,
  Calendar as CalIcon, Wallet, Crosshair, Radar, Fingerprint,
  Banknote, TrendingUp, AlertTriangle, Lightbulb
} from "lucide-react";
import { cn } from "@/lib/utils";

type TimeFilter = 'Daily' | 'Weekly' | 'Monthly' | 'All';
const FILTERS: TimeFilter[] = ['Daily', 'Weekly', 'Monthly', 'All'];

const getCurrentWeek = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const week1 = new Date(d.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  return `${d.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
};

interface ChartEntry {
  date: string;
  rawDate: Date;
  income: number;
  expense: number;
  transfer: number;
  net: number;
}

interface Analytics {
  totalIncome: number;
  totalExpense: number;
  totalTransfer: number;
  net: number;
  txCount: number;
  expenseCategories: { name: string; amount: number; percent: number }[];
  incomeCategories: { name: string; amount: number; percent: number }[];
  chartData: ChartEntry[];
}

const computeAnalytics = (data: any[]): Analytics => {
  let incomeAmount = 0, expenseAmount = 0, transferAmount = 0;
  let incomeCount = 0, expenseCount = 0, transferCount = 0;
  const expenseMap: Record<string, number> = {};
  const incomeMap: Record<string, number> = {};
  const chartMap: Record<string, { date: Date; income: number; expense: number; transfer: number }> = {};

  data.forEach((tx: any) => {
    const amount = Number(tx.amount) || 0;

    if (tx.type === "income") {
      incomeAmount += amount;
      incomeCount++;
      incomeMap[tx.category] = (incomeMap[tx.category] || 0) + amount;
    } else if (tx.type === "expense") {
      expenseAmount += amount;
      expenseCount++;
      expenseMap[tx.category] = (expenseMap[tx.category] || 0) + amount;
    } else if (tx.type === "transfer") {
      transferAmount += amount;
      transferCount++;
    }

    if (!tx.date) return;
    const txDate = new Date(tx.date);
    if (isNaN(txDate.getTime())) return;

    const dateKey = txDate.toISOString().split('T')[0];
    if (!chartMap[dateKey]) chartMap[dateKey] = { date: txDate, income: 0, expense: 0, transfer: 0 };
    if (tx.type === "income") chartMap[dateKey].income += amount;
    else if (tx.type === "expense") chartMap[dateKey].expense += amount;
    else if (tx.type === "transfer") chartMap[dateKey].transfer += amount;
  });

  const processMap = (map: Record<string, number>, total: number) => {
    return Object.keys(map).map(key => ({
      name: key,
      amount: map[key],
      percent: total === 0 ? 0 : Math.round((map[key] / total) * 100)
    })).sort((a, b) => b.amount - a.amount);
  };

  const chartData: ChartEntry[] = Object.keys(chartMap).sort().map(dateKey => {
    const entry = chartMap[dateKey];
    return {
      date: entry.date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
      rawDate: entry.date,
      income: entry.income,
      expense: entry.expense,
      transfer: entry.transfer,
      net: entry.income - entry.expense,
    };
  });

  return {
    totalIncome: incomeAmount,
    totalExpense: expenseAmount,
    totalTransfer: transferAmount,
    net: incomeAmount - expenseAmount,
    txCount: incomeCount + expenseCount + transferCount,
    expenseCategories: processMap(expenseMap, expenseAmount),
    incomeCategories: processMap(incomeMap, incomeAmount),
    chartData,
  };
};

const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);

export default function AnalyticsGrid() {
  const { data: session } = useSession();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeFilter, setActiveFilter] = useState<TimeFilter>('Monthly');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeek());
  const [selectedWalletId, setSelectedWalletId] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedCategoryType, setSelectedCategoryType] = useState<"all" | "income" | "expense">("all");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [resTx, resWallet] = await Promise.all([
          fetch("/api/transactions", { cache: "no-store" }),
          fetch("/api/wallets", { cache: "no-store" })
        ]);

        if (resTx.ok) {
          const txData = await resTx.json();
          setTransactions(Array.isArray(txData) ? txData : (txData?.data || []));
        }
        if (resWallet.ok) {
          const walletData = await resWallet.json();
          setWallets(Array.isArray(walletData) ? walletData : (walletData?.data || []));
        }
      } catch (error) {
        console.error("Failed to fetch data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    return transactions.filter(tx => {
      if (!tx.date) return false;
      const txDateObj = new Date(tx.date);
      if (isNaN(txDateObj.getTime())) return false;

      const txDateStr = txDateObj.toISOString().split('T')[0];

      if (activeFilter === 'Daily' && txDateStr !== selectedDate) return false;
      if (activeFilter === 'Weekly') {
        if (!selectedWeek) return true;
        const [y, w] = selectedWeek.split('-W');
        const d = new Date(txDateObj);
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
        const week1 = new Date(d.getFullYear(), 0, 4);
        const txWeekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
        if (d.getFullYear() !== parseInt(y) || txWeekNum !== parseInt(w)) return false;
      }
      if (activeFilter === 'Monthly' && !txDateStr.startsWith(selectedMonth)) return false;
      if (selectedWalletId !== "all" && tx.walletId !== selectedWalletId) return false;
      if (selectedCategory !== "all" && tx.category !== selectedCategory) return false;
      if (selectedCategoryType !== "all" && tx.type !== selectedCategoryType) return false;
      return true;
    });
  }, [transactions, activeFilter, selectedDate, selectedMonth, selectedWeek, selectedWalletId, selectedCategory, selectedCategoryType]);

  const uniqueCategories = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    const cats = new Map<string, { name: string; type: string }>();
    transactions.forEach((tx: any) => {
      if (tx.category && !cats.has(tx.category)) {
        cats.set(tx.category, { name: tx.category, type: tx.type });
      }
    });
    return Array.from(cats.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [transactions]);

  const analytics = useMemo(() => computeAnalytics(filteredData), [filteredData]);
  const overallAnalytics = useMemo(() => computeAnalytics(Array.isArray(transactions) ? transactions : []), [transactions]);

  const walletMap = useMemo(() => {
    const map: Record<string, string> = {};
    wallets.forEach(w => { map[w.id] = w.name; });
    return map;
  }, [wallets]);

  const expenseWalletBreakdown = useMemo(() => {
    if (selectedCategory === "all") return [];
    const map: Record<string, number> = {};
    let total = 0;
    filteredData.forEach((tx: any) => {
      if (tx.type === "expense") {
        const wid = tx.walletId || "unknown";
        const amt = Number(tx.amount) || 0;
        map[wid] = (map[wid] || 0) + amt;
        total += amt;
      }
    });
    return Object.keys(map).map(wid => ({
      name: walletMap[wid] || wid,
      amount: map[wid],
      percent: total > 0 ? Math.round((map[wid] / total) * 100) : 0,
    })).sort((a, b) => b.amount - a.amount);
  }, [selectedCategory, filteredData, walletMap]);

  const incomeWalletBreakdown = useMemo(() => {
    if (selectedCategory === "all") return [];
    const map: Record<string, number> = {};
    let total = 0;
    filteredData.forEach((tx: any) => {
      if (tx.type === "income") {
        const wid = tx.walletId || "unknown";
        const amt = Number(tx.amount) || 0;
        map[wid] = (map[wid] || 0) + amt;
        total += amt;
      }
    });
    return Object.keys(map).map(wid => ({
      name: walletMap[wid] || wid,
      amount: map[wid],
      percent: total > 0 ? Math.round((map[wid] / total) * 100) : 0,
    })).sort((a, b) => b.amount - a.amount);
  }, [selectedCategory, filteredData, walletMap]);

  const totalAssets = Array.isArray(wallets) ? wallets.filter(w => !['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + (Number(curr.balance) || 0), 0) : 0;
  const totalDebts = Array.isArray(wallets) ? wallets.filter(w => ['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + (Number(curr.balance) || 0), 0) : 0;
  const netWorth = totalAssets - totalDebts;

  const overallDays = useMemo(() => {
    if (!Array.isArray(transactions)) return 1;
    const dates = new Set<string>();
    transactions.forEach((tx: any) => {
      if (tx.date) {
        const d = new Date(tx.date);
        if (!isNaN(d.getTime())) dates.add(d.toISOString().split('T')[0]);
      }
    });
    return Math.max(dates.size, 1);
  }, [transactions]);
  const overallAvgDailyExpense = overallAnalytics.totalExpense / overallDays;
  const overallRunwayDays = overallAvgDailyExpense > 0 ? Math.floor(netWorth / overallAvgDailyExpense) : 999;
  const overallSavingsRate = overallAnalytics.totalIncome > 0 ? (overallAnalytics.net / overallAnalytics.totalIncome) * 100 : (overallAnalytics.net < 0 ? -100 : 0);

  const prevPeriodData = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return null;

    if (activeFilter === 'All') {
      const sorted = [...transactions].filter(tx => tx.date).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const mid = Math.floor(sorted.length / 2);
      const older = sorted.slice(0, mid);
      return computeAnalytics(older);
    }

    const prevList: any[] = [];

    transactions.forEach(tx => {
      if (!tx.date) return;
      const d = new Date(tx.date);
      if (isNaN(d.getTime())) return;
      const s = d.toISOString().split('T')[0];

      if (activeFilter === 'Daily') {
        const today = new Date(selectedDate);
        const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
        const yStr = yesterday.toISOString().split('T')[0];
        if (s === yStr) prevList.push(tx);
      } else if (activeFilter === 'Weekly') {
        if (!selectedWeek) return;
        const [y, w] = selectedWeek.split('-W').map(Number);
        const getWeekNum = (date: Date) => {
          const d2 = new Date(date); d2.setDate(d2.getDate() + 3 - (d2.getDay() + 6) % 7);
          const w1 = new Date(d2.getFullYear(), 0, 4);
          return 1 + Math.round(((d2.getTime() - w1.getTime()) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7);
        };
        const wn = getWeekNum(d);
        const wy = d.getFullYear();
        let py = y, pw = w - 1;
        if (pw < 1) { pw = 52; py--; }
        if (wy === py && wn === pw) prevList.push(tx);
      } else if (activeFilter === 'Monthly') {
        const [y, m] = selectedMonth.split('-').map(Number);
        const pm = m === 1 ? 12 : m - 1;
        const py = m === 1 ? y - 1 : y;
        const prevPrefix = `${py}-${String(pm).padStart(2, '0')}`;
        if (s.startsWith(prevPrefix)) prevList.push(tx);
      }
    });

    return computeAnalytics(prevList);
  }, [transactions, activeFilter, selectedDate, selectedMonth, selectedWeek]);

  const getAnomaly = () => {
    if (overallAnalytics.expenseCategories.length > 0) {
      const topExpense = overallAnalytics.expenseCategories[0];
      if (topExpense.percent > 40) return `Warning: ~${topExpense.percent}% of funds are concentrated in [${topExpense.name.toUpperCase()}]. Review allocation.`;
    }
    return "SOC Audit: No structural anomalies detected. Financial perimeter secure.";
  };

  const isAnomaly = overallAnalytics.expenseCategories.length > 0 && overallAnalytics.expenseCategories[0].percent > 40;

  const getInvestmentRecommendation = () => {
    const ieRatio = overallAnalytics.totalExpense > 0 ? overallAnalytics.totalIncome / overallAnalytics.totalExpense : 99;
    const topCat = overallAnalytics.expenseCategories[0]?.name ?? null;
    const topCatPct = overallAnalytics.expenseCategories[0]?.percent ?? 0;

    const issues: string[] = [];
    if (overallSavingsRate < 5) issues.push("savings rate");
    if (overallRunwayDays < 30) issues.push("runway");
    if (ieRatio < 1) issues.push("ie ratio");
    if (netWorth < 0) issues.push("negative net worth");
    if (topCatPct > 50) issues.push("expense concentration");

    if (issues.length > 1) {
      return {
        profile: "Needs Improvement",
        accent: "red",
        badge: "bg-red-500/10 text-red-400 border-red-500/30",
        iconColor: "text-red-400",
        description: "Focus on financial fundamentals before investing.",
        explanation: `We detected ${issues.length} critical areas: ${issues.join(", ")}. Priority: build an emergency fund (3-6x monthly expenses) and reduce spending.`,
        actionTips: [
          "Target a minimum 10% savings rate from income",
          "Build an emergency fund worth 3-6 months of expenses",
          "Reduce spending in the largest expense category",
        ],
        allocation: [
          { name: "Savings / Deposit", pct: 70, color: "bg-emerald-500" },
          { name: "Government Bonds", pct: 20, color: "bg-indigo-500" },
          { name: "Gold", pct: 10, color: "bg-amber-500" },
        ],
      };
    }

    if (overallSavingsRate < 15 || ieRatio < 1.5 || overallRunwayDays < 90) {
      return {
        profile: "Conservative",
        accent: "emerald",
        badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
        iconColor: "text-emerald-400",
        description: "Capital preservation and liquidity first.",
        explanation: `Savings rate ${overallSavingsRate.toFixed(1)}% and I/E ratio ${ieRatio.toFixed(2)}x indicate a low-risk profile. Focus on low-volatility instruments.`,
        actionTips: [
          "Allocate 10-15% of income for regular investment",
          "Maintain 3-6 months emergency fund",
          "Avoid high-risk instruments (penny stocks, crypto)",
        ],
        allocation: [
          { name: "Deposit / Government Bonds", pct: 45, color: "bg-emerald-500" },
          { name: "Money Market Funds", pct: 25, color: "bg-indigo-500" },
          { name: "Gold", pct: 15, color: "bg-amber-500" },
          { name: "Blue Chip Stocks", pct: 15, color: "bg-sky-500" },
        ],
      };
    }

    if (overallSavingsRate < 30 || ieRatio < 3 || overallRunwayDays < 180) {
      return {
        profile: "Moderate",
        accent: "amber",
        badge: "bg-amber-500/10 text-amber-400 border-amber-500/30",
        iconColor: "text-amber-400",
        description: "Balance between growth and security.",
        explanation: `Savings rate ${overallSavingsRate.toFixed(1)}% and I/E ratio ${ieRatio.toFixed(2)}x indicate a moderate risk profile. Suitable for long-term growth diversification.`,
        actionTips: [
          "Allocate 15-25% of income for investment",
          "Apply monthly dollar-cost averaging (DCA)",
          "Rebalance portfolio every 6 months",
        ],
        allocation: [
          { name: "Blue Chip Stocks", pct: 35, color: "bg-sky-500" },
          { name: "Corporate Bonds", pct: 25, color: "bg-indigo-500" },
          { name: "Balanced Mutual Funds", pct: 20, color: "bg-violet-500" },
          { name: "Gold / Precious Metals", pct: 10, color: "bg-amber-500" },
          { name: "Deposit", pct: 10, color: "bg-emerald-500" },
        ],
      };
    }

    return {
      profile: "Growth",
      accent: "sky",
      badge: "bg-sky-500/10 text-sky-400 border-sky-500/30",
      iconColor: "text-sky-400",
      description: "Aggressive for long-term wealth accumulation.",
      explanation: `Savings rate ${overallSavingsRate.toFixed(1)}% and I/E ratio ${ieRatio.toFixed(2)}x indicate an aggressive risk profile. Allocate heavily to high-growth instruments.`,
      actionTips: [
        "Allocate 25-35% of income for investment",
        "Focus on long-term growth (5-10 years)",
        "Be prepared for short-term market volatility",
      ],
      allocation: [
        { name: "Growth & Tech Stocks", pct: 50, color: "bg-sky-500" },
        { name: "Equity Mutual Funds", pct: 25, color: "bg-violet-500" },
        { name: "Crypto (BTC/ETH)", pct: 10, color: "bg-orange-500" },
        { name: "Gold", pct: 10, color: "bg-amber-500" },
        { name: "Bonds", pct: 5, color: "bg-indigo-500" },
      ],
    };
  };

  const maxChartVal = useMemo(() => {
    if (analytics.chartData.length === 0) return 1;
    let max = 0;
    analytics.chartData.forEach(d => {
      if (d.income > max) max = d.income;
      if (d.expense > max) max = d.expense;
      if (d.transfer > max) max = d.transfer;
    });
    return max || 1;
  }, [analytics.chartData]);

  return (
    <div className="flex h-[100dvh] w-full bg-[#050505] text-white overflow-hidden overscroll-none font-sans relative flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">

      {/* TOP BAR */}
      <div className="flex shrink-0 border-b border-white/5 z-30">
        <div className="hidden md:flex w-64 h-28 items-center px-8 bg-[#050505] border-r border-white/5">
          <h1 className="text-2xl font-serif tracking-widest text-white">
            SAKUIN<span className="text-emerald-500">.</span>
          </h1>
        </div>
        <header className="flex-1 flex flex-col lg:flex-row lg:items-center justify-between gap-2 md:gap-4 px-3 md:px-6 lg:px-10 bg-[#050505] py-2 md:py-5">
            <div className="flex flex-col gap-1 md:gap-2 min-w-0">
              <div className="flex items-center gap-2 md:gap-3">
                <Radar size={16} className="md:hidden text-emerald-500 animate-[spin_4s_linear_infinite]" />
                <Radar size={20} className="hidden md:block text-emerald-500 animate-[spin_4s_linear_infinite]" />
                <h1 className="text-xl md:text-3xl font-serif text-white tracking-tight">System <span className="text-emerald-500 italic">Audit.</span></h1>
              </div>
              <p className="hidden md:flex text-[10px] font-mono text-zinc-500 uppercase tracking-[0.2em] items-center gap-2">
                Scanning {analytics.txCount} records &middot; System Active
              </p>
            </div>

            <div className="flex items-center gap-2 md:gap-3 overflow-x-auto flex-nowrap [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex items-center gap-1.5 md:gap-2 bg-black/50 border border-white/10 px-2 md:px-3 py-1.5 md:py-2 rounded-xl backdrop-blur-md shrink-0">
                <Wallet size={12} className="md:hidden text-emerald-500/70 shrink-0" />
                <Wallet size={14} className="hidden md:block text-emerald-500/70 shrink-0" />
                <select value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)} className="bg-transparent text-[10px] md:text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer max-w-[80px] md:max-w-none [&>option]:bg-[#0a0a0a]">
                  <option value="all">All Wallets</option>
                  {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-1.5 md:gap-2 bg-black/50 border border-white/10 px-2 md:px-3 py-1.5 md:py-2 rounded-xl backdrop-blur-md shrink-0">
                <Crosshair size={12} className="md:hidden text-emerald-500/70 shrink-0" />
                <Crosshair size={14} className="hidden md:block text-emerald-500/70 shrink-0" />
                <select value={selectedCategoryType} onChange={(e) => { setSelectedCategoryType(e.target.value as any); setSelectedCategory("all"); }} className="bg-transparent text-[10px] md:text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer max-w-[80px] md:max-w-none [&>option]:bg-[#0a0a0a]">
                  <option value="all">All Types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 md:gap-2 bg-black/50 border border-white/10 px-2 md:px-3 py-1.5 md:py-2 rounded-xl backdrop-blur-md shrink-0">
                <Radar size={12} className="md:hidden text-emerald-500/70 shrink-0" />
                <Radar size={14} className="hidden md:block text-emerald-500/70 shrink-0" />
                <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="bg-transparent text-[10px] md:text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer max-w-[90px] md:max-w-[140px] [&>option]:bg-[#0a0a0a]">
                  <option value="all">All Categories</option>
                  {uniqueCategories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>

              <div className="flex bg-black/50 border border-white/10 p-1 rounded-xl backdrop-blur-md shrink-0">
                {FILTERS.map(filter => (
                  <button
                    key={filter} onClick={() => setActiveFilter(filter)}
                    className={cn(
                      "px-3 md:px-4 py-2 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all whitespace-nowrap",
                      activeFilter === filter ? "bg-white/10 text-emerald-400 font-bold border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.1)]" : "text-zinc-500 hover:text-zinc-300"
                    )}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              {activeFilter !== 'All' && (
                <div className="flex items-center gap-1.5 md:gap-3 bg-black/50 border border-white/10 px-2 md:px-4 py-1.5 md:py-2 rounded-xl backdrop-blur-md shrink-0">
                  <CalIcon size={12} className="md:hidden text-emerald-500/70 shrink-0" />
                  <CalIcon size={14} className="hidden md:block text-emerald-500/70 shrink-0" />
                  {activeFilter === 'Daily' && <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent text-[10px] md:text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer w-[100px] md:w-auto" />}
                  {activeFilter === 'Weekly' && <input type="week" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)} className="bg-transparent text-[10px] md:text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer w-[100px] md:w-auto" />}
                  {activeFilter === 'Monthly' && <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="bg-transparent text-[10px] md:text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer w-[100px] md:w-auto" />}
                </div>
              )}
            </div>
        </header>
      </div>

      {/* CONTENT */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar hideLogo />

        <main className="flex-1 h-full overflow-y-auto overflow-x-hidden relative overscroll-none pb-16 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="hidden md:block fixed top-[-20%] left-[-10%] w-[500px] h-[500px] bg-emerald-900/10 blur-[120px] pointer-events-none rounded-full" />
          <div className="hidden md:block fixed bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-indigo-900/10 blur-[120px] pointer-events-none rounded-full" />

          <div className="p-4 md:p-6 lg:p-10 flex flex-col gap-4 md:gap-8 relative z-10 min-w-0 max-w-[1600px] mx-auto">

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 min-w-0 animate-pulse">
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6"><div className="w-24 h-3 bg-zinc-800 rounded" /><div className="w-36 h-8 bg-zinc-800 rounded" /></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6"><div className="w-24 h-3 bg-zinc-800 rounded" /><div className="w-36 h-8 bg-zinc-800 rounded" /></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-2 flex flex-col justify-between gap-6"><div className="flex items-center justify-between"><div className="w-32 h-3 bg-zinc-800 rounded" /><div className="w-24 h-3 bg-zinc-800 rounded" /></div><div className="flex items-end justify-between"><div><div className="w-40 h-8 bg-zinc-800 rounded" /><div className="w-20 h-3 bg-zinc-800 rounded mt-2" /></div><div className="text-right"><div className="w-16 h-6 bg-zinc-800 rounded" /><div className="w-24 h-3 bg-zinc-800 rounded mt-1" /></div></div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-3 lg:row-span-2 flex flex-col"><div className="flex items-center justify-between mb-6"><div className="flex flex-col gap-2"><div className="w-36 h-5 bg-zinc-800 rounded" /><div className="w-24 h-3 bg-zinc-800 rounded" /></div></div><div className="flex-1 w-full min-h-[280px] bg-zinc-800/50 rounded-xl" /></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col"><div className="w-32 h-5 bg-zinc-800 rounded mb-6" /><div className="flex flex-col gap-4">{Array.from({length:4}).map((_,i)=><div key={i} className="flex flex-col gap-2"><div className="flex items-center justify-between"><div className="w-20 h-3 bg-zinc-800 rounded" /><div className="w-16 h-3 bg-zinc-800 rounded" /></div><div className="w-full h-1.5 bg-zinc-800 rounded" /></div>)}</div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col"><div className="w-32 h-5 bg-zinc-800 rounded mb-6" /><div className="flex flex-col gap-4">{Array.from({length:3}).map((_,i)=><div key={i} className="flex flex-col gap-2"><div className="flex items-center justify-between"><div className="w-20 h-3 bg-zinc-800 rounded" /><div className="w-16 h-3 bg-zinc-800 rounded" /></div><div className="w-full h-1.5 bg-zinc-800 rounded" /></div>)}</div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-4 flex flex-col gap-4"><div className="flex flex-wrap gap-x-6 gap-y-2">{Array.from({length:3}).map((_,i)=><div key={i} className="flex items-center gap-2"><div className="w-12 h-3 bg-zinc-800 rounded" /><div className="w-16 h-4 bg-zinc-800 rounded" /></div>)}</div></div>
              <div className="p-4 rounded-2xl bg-black border border-white/5 lg:col-span-4 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-zinc-800 shrink-0" /><div className="flex flex-col gap-2 flex-1"><div className="w-32 h-3 bg-zinc-800 rounded" /><div className="w-64 h-3 bg-zinc-800 rounded" /></div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-4 flex flex-col gap-4">{Array.from({length:3}).map((_,i)=><div key={i} className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-zinc-800 shrink-0" /><div className="flex flex-col gap-1.5 flex-1"><div className="w-48 h-3 bg-zinc-800 rounded" /><div className="w-32 h-3 bg-zinc-800 rounded" /></div></div>)}</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 min-w-0">

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6 shadow-xl backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/30 transition-colors">
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 blur-[30px] rounded-full" />
                <div className="flex items-center justify-between z-10">
                  <span className="text-[10px] font-mono text-emerald-500 uppercase tracking-widest flex items-center gap-2">
                    <ArrowDownRight size={14} /> Total Inflow
                  </span>
                </div>
                <div className="z-10 min-w-0">
                  <h2 className="text-2xl md:text-3xl font-serif text-white tracking-tight truncate">{formatRupiah(analytics.totalIncome)}</h2>
                  <p className="text-[10px] font-mono text-zinc-600 mt-1">Income Source</p>
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6 shadow-xl backdrop-blur-xl relative overflow-hidden group hover:border-red-500/30 transition-colors">
                <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 blur-[30px] rounded-full" />
                <div className="flex items-center justify-between z-10">
                  <span className="text-[10px] font-mono text-red-500 uppercase tracking-widest flex items-center gap-2">
                    <ArrowUpRight size={14} /> Total Outflow
                  </span>
                </div>
                <div className="z-10 min-w-0">
                  <h2 className="text-2xl md:text-3xl font-serif text-white tracking-tight truncate">{formatRupiah(analytics.totalExpense)}</h2>
                  <p className="text-[10px] font-mono text-zinc-600 mt-1">Expense Drain</p>
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6 shadow-xl backdrop-blur-xl lg:col-span-2 group hover:border-indigo-500/30 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                    <Crosshair size={14} /> Asset Integrity
                  </span>
                  <span className={cn("text-xs font-mono font-bold px-2 py-1 rounded-md", overallSavingsRate >= 20 ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400")}>
                    Savings Rate: {overallSavingsRate.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-2xl md:text-4xl font-serif text-white tracking-tight truncate">{formatRupiah(netWorth)}</h2>
                    <p className="text-[10px] font-mono text-zinc-600 mt-1">Net Liquidity</p>
                  </div>
                  <div className="text-right shrink-0">
                    <h3 className="text-lg md:text-xl font-mono text-zinc-300">{overallRunwayDays > 1000 ? "∞" : overallRunwayDays}</h3>
                    <p className="text-[10px] font-mono text-zinc-600">Days Runway</p>
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-3 lg:row-span-2 flex flex-col min-w-0 overflow-hidden">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-serif text-white">Cash Flow Trends</h3>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Income · Expense · Transfer</span>
                  </div>
                  <Activity size={18} className="text-zinc-600" />
                </div>

                <div className="flex-1 w-full min-h-[180px] md:min-h-[280px] max-h-[400px] overflow-hidden relative">
                  {analytics.chartData.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Data Available</div>
                  ) : (() => {
                    const data = analytics.chartData.slice(-30);
                    const w = 800; const h = 280; const padX = 50; const padTop = 20; const padBottom = 35;
                    const chartW = w - padX * 2; const chartH = h - padTop - padBottom;

                    const allVals = data.flatMap(d => [d.income, d.expense, d.transfer]);
                    const maxVal = Math.max(...allVals, 1);
                    const scaleY = (v: number) => padTop + chartH - (v / maxVal) * chartH;
                    const scaleX = (i: number) => padX + (i / Math.max(data.length - 1, 1)) * chartW;

                    const pts = (key: string) => data.map((d, i) => ({ x: scaleX(i), y: scaleY((d as any)[key]) }));

                    const smoothPath = (points: { x: number; y: number }[]) => {
                      if (points.length < 2) return '';
                      let d = `M ${points[0].x},${points[0].y}`;
                      for (let i = 0; i < points.length - 1; i++) {
                        const p0 = points[Math.max(0, i - 1)];
                        const p1 = points[i];
                        const p2 = points[i + 1];
                        const p3 = points[Math.min(points.length - 1, i + 2)];
                        const cp1x = p1.x + (p2.x - p0.x) / 6;
                        const cp1y = p1.y + (p2.y - p0.y) / 6;
                        const cp2x = p2.x - (p3.x - p1.x) / 6;
                        const cp2y = p2.y - (p3.y - p1.y) / 6;
                        d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
                      }
                      return d;
                    };

                    const smoothArea = (points: { x: number; y: number }[]) => {
                      if (points.length < 2) return '';
                      const baseY = padTop + chartH;
                      const top = smoothPath(points);
                      return `${top} L ${points[points.length - 1].x},${baseY} L ${points[0].x},${baseY} Z`;
                    };

                    const lineConfigs = [
                      { key: 'income', color: '#10b981' },
                      { key: 'expense', color: '#ef4444' },
                      { key: 'transfer', color: '#6366f1' },
                    ];

                    return (
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
                        <defs>
                          {lineConfigs.map(l => (
                            <linearGradient key={l.key} id={`area-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={l.color} stopOpacity="0.25" />
                              <stop offset="100%" stopColor={l.color} stopOpacity="0.01" />
                            </linearGradient>
                          ))}
                        </defs>

                        {[0, maxVal / 2, maxVal].map(v => (
                          <line key={`grid-${v}`} x1={padX} y1={scaleY(v)} x2={padX + chartW} y2={scaleY(v)} stroke="white" strokeOpacity="0.06" strokeWidth="1" strokeDasharray="3,3" />
                        ))}

                        {lineConfigs.map(l => {
                          const p = pts(l.key);
                          return <path key={`area-${l.key}`} d={smoothArea(p)} fill={`url(#area-${l.key})`} />;
                        })}

                        {lineConfigs.map(l => {
                          const p = pts(l.key);
                          return <path key={`line-${l.key}`} d={smoothPath(p)} fill="none" stroke={l.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />;
                        })}

                        {hoverIdx !== null && (() => {
                          const cx = scaleX(hoverIdx);
                          const rightSide = hoverIdx > data.length * 0.6;
                          const tooltipX = rightSide ? cx - 185 : cx + 14;
                          const colX = rightSide ? cx - 170 : cx + 22;
                          const labelX = rightSide ? cx - 155 : cx + 38;
                          const valX = rightSide ? cx - 22 : cx + 148;
                          return (
                            <g>
                              <line x1={cx} y1={padTop} x2={cx} y2={padTop + chartH} stroke="white" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="3,3" />
                              {lineConfigs.map(l => {
                                const val = (data[hoverIdx] as any)[l.key] as number;
                                return (
                                  <circle key={l.key} cx={cx} cy={scaleY(val)} r="4" fill={l.color} stroke="#030303" strokeWidth="2" />
                                );
                              })}
                              <rect x={tooltipX} y={padTop + 2} width="175" height="94" rx="8" fill="#0a0a0a" fillOpacity="0.95" stroke="white" strokeOpacity="0.15" />
                              <text x={colX} y={padTop + 18} fill="#e4e4e7" fontSize="10" fontFamily="mono" fontWeight="bold">{data[hoverIdx].date}</text>
                              {([
                                ['Income', (data[hoverIdx] as any).income, '#10b981'] as const,
                                ['Expense', (data[hoverIdx] as any).expense, '#ef4444'] as const,
                                ['Transfer', (data[hoverIdx] as any).transfer, '#6366f1'] as const,
                              ]).map(([label, val, color], idx) => (
                                <g key={label}>
                                  <rect x={labelX} y={padTop + 28 + idx * 22} width="9" height="9" rx="2" fill={color} />
                                  <text x={labelX + 15} y={padTop + 36 + idx * 22} fill="#d4d4d8" fontSize="10" fontFamily="mono">{label}</text>
                                  <text x={valX} y={padTop + 36 + idx * 22} fill="white" fontSize="10" fontFamily="mono" textAnchor="end" fontWeight="bold">{formatRupiah(val)}</text>
                                </g>
                              ))}
                            </g>
                          );
                        })()}

                        {data.map((d, i) => (
                          <rect key={`hit-${i}`} x={scaleX(i) - 12} y={padTop} width={24} height={chartH} fill="transparent"
                            onMouseEnter={() => setHoverIdx(i)}
                            onMouseLeave={() => setHoverIdx(null)}
                          />
                        ))}

                        {[0, maxVal / 2, maxVal].map(v => (
                          <text key={`y-${v}`} x={padX - 8} y={scaleY(v) + 4} textAnchor="end" fill="#71717a" fontSize="9" fontFamily="mono">
                            {formatRupiah(v)}
                          </text>
                        ))}

                        {data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 6)) === 0 || i === data.length - 1).map(d => {
                          const idx = data.indexOf(d);
                          return (
                            <text key={`x-${idx}`} x={scaleX(idx)} y={h - 6} textAnchor="middle" fill="#71717a" fontSize="9" fontFamily="mono">
                              {d.date}
                            </text>
                          );
                        })}
                      </svg>
                    );
                  })()}
                </div>

                <div className="flex items-center justify-center gap-5 mt-4">
                  <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_5px_#10b981]" /><span className="text-[9px] font-mono text-zinc-500">Income</span></div>
                  <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_5px_#ef4444]" /><span className="text-[9px] font-mono text-zinc-500">Expense</span></div>
                  <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_5px_#6366f1]" /><span className="text-[9px] font-mono text-zinc-500">Transfer</span></div>
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl flex flex-col min-w-0">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-serif text-white">Expense Radar</h3>
                    <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">{selectedCategory !== "all" ? "by Wallet" : "by Category"}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-4 overflow-y-auto pr-2 max-h-[400px] [&::-webkit-scrollbar]:hidden">
                  {(selectedCategory !== "all" ? expenseWalletBreakdown : analytics.expenseCategories).length === 0 ? (
                    <div className="py-10 text-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Expense Data</div>
                  ) : (
                    (selectedCategory !== "all" ? expenseWalletBreakdown : analytics.expenseCategories).map((item, i) => (
                      <div key={i} className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-zinc-300 uppercase tracking-wider">{item.name}</span>
                          <span className="text-[10px] font-mono text-zinc-500">{formatRupiah(item.amount)}</span>
                        </div>
                        <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className={cn("h-full rounded-full", i === 0 ? "bg-red-500 shadow-[0_0_8px_#ef4444]" : i === 1 ? "bg-orange-500" : "bg-indigo-500")} style={{ width: `${item.percent}%` }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl flex flex-col min-w-0">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-serif text-white">Income Sources</h3>
                    <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">{selectedCategory !== "all" ? "by Wallet" : "by Category"}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-4 overflow-y-auto pr-2 max-h-[400px] [&::-webkit-scrollbar]:hidden">
                  {(selectedCategory !== "all" ? incomeWalletBreakdown : analytics.incomeCategories).length === 0 ? (
                    <div className="py-10 text-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Data</div>
                  ) : (
                    (selectedCategory !== "all" ? incomeWalletBreakdown : analytics.incomeCategories).map((item, i) => (
                      <div key={i} className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-zinc-300 uppercase tracking-wider">{item.name}</span>
                          <span className="text-[10px] font-mono text-zinc-500">{formatRupiah(item.amount)}</span>
                        </div>
                        <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className={cn("h-full rounded-full", i === 0 ? "bg-emerald-500 shadow-[0_0_8px_#10b981]" : i === 1 ? "bg-teal-500" : "bg-sky-500")} style={{ width: `${item.percent}%` }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {(() => {
                if (!prevPeriodData) return (
                  <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-4 flex items-center justify-center">
                    <span className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No previous period data for comparison</span>
                  </div>
                );
                const incomeChange = prevPeriodData.totalIncome > 0 ? ((analytics.totalIncome - prevPeriodData.totalIncome) / prevPeriodData.totalIncome) * 100 : (analytics.totalIncome > 0 ? 100 : 0);
                const expenseChange = prevPeriodData.totalExpense > 0 ? ((analytics.totalExpense - prevPeriodData.totalExpense) / prevPeriodData.totalExpense) * 100 : (analytics.totalExpense > 0 ? 100 : 0);
                const netChange = prevPeriodData.net !== 0 ? ((analytics.net - prevPeriodData.net) / Math.abs(prevPeriodData.net)) * 100 : (analytics.net !== 0 ? 100 : 0);

                const fmtPeriod = (label: string) => {
                  if (!label || label === 'Recent' || label === 'Earlier') return label;
                  const parts = label.split('-');
                  if (parts.length === 2 && label.includes('-W')) return `W${parts[1]}`;
                  if (parts.length === 2 && parts[0].length === 4) return new Date(+parts[0], +parts[1] - 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                  if (parts.length === 3) return new Date(label).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  return label;
                };
                const fmtAmount = (v: number) => v === 0 ? '-' : formatRupiah(v);

                interface PeriodLabel { current: string; prev: string; }
                const getPeriodLabels = (): PeriodLabel => {
                  if (activeFilter === 'Monthly') {
                    const [y, m] = selectedMonth.split('-').map(Number);
                    const pm = m === 1 ? 12 : m - 1;
                    const py = m === 1 ? y - 1 : y;
                    return { current: selectedMonth, prev: `${py}-${String(pm).padStart(2, '0')}` };
                  }
                  if (activeFilter === 'Daily') {
                    const d = new Date(selectedDate); d.setDate(d.getDate() - 1);
                    return { current: selectedDate, prev: d.toISOString().split('T')[0] };
                  }
                  if (activeFilter === 'Weekly') {
                    const [y, w] = selectedWeek.split('-W').map(Number);
                    let py = y, pw = w - 1;
                    if (pw < 1) { pw = 52; py--; }
                    return { current: selectedWeek, prev: `${py}-W${String(pw).padStart(2, '0')}` };
                  }
                  return { current: 'Recent', prev: 'Earlier' };
                };
                const labels = getPeriodLabels();

                const rows = [
                  { label: 'Income', current: analytics.totalIncome, prev: prevPeriodData.totalIncome, change: incomeChange, goodUp: true },
                  { label: 'Expense', current: analytics.totalExpense, prev: prevPeriodData.totalExpense, change: expenseChange, goodUp: false },
                  { label: 'Net', current: analytics.net, prev: prevPeriodData.net, change: netChange, goodUp: true },
                ];

                return (
                  <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-4 flex flex-col gap-5">
                    <div className="flex items-center gap-3">
                      <Activity size={16} className="text-indigo-400" />
                      <h3 className="text-sm font-serif text-white">Period Comparison</h3>
                      <span className="text-[9px] font-mono text-zinc-600 tracking-wider ml-1">{fmtPeriod(labels.current)} ↔ {fmtPeriod(labels.prev)}</span>
                    </div>
                    <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="grid grid-cols-[1fr_1fr_1fr_1.2fr] gap-x-3 md:gap-x-4 gap-y-3 items-center min-w-[400px] md:min-w-0">
                      <div className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest" />
                      <div className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest text-right">{fmtPeriod(labels.current)}</div>
                      <div className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest text-right">{fmtPeriod(labels.prev)}</div>
                      <div className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest text-right">Change</div>
                      <div className="col-span-4 h-px bg-white/5" />
                      {rows.map(row => {
                        const isPositive = row.change >= 0;
                        const color = row.goodUp ? (isPositive ? 'text-emerald-400' : 'text-red-400') : (isPositive ? 'text-red-400' : 'text-emerald-400');
                        return (
                          <React.Fragment key={row.label}>
                            <div className="text-[11px] font-mono text-zinc-400">{row.label}</div>
                            <div className="text-[11px] font-mono text-zinc-300 text-right">{fmtAmount(row.current)}</div>
                            <div className="text-[11px] font-mono text-zinc-500 text-right">{fmtAmount(row.prev)}</div>
                            <div className={cn("text-[11px] font-mono font-bold text-right flex items-center justify-end gap-1", color)}>
                              {row.current === 0 && row.prev === 0 ? (
                                <span className="text-zinc-600">0%</span>
                              ) : (
                                <>{isPositive ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}{Math.abs(row.change).toFixed(1)}%</>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                    </div>
                  </div>
                );
              })()}

              <div className="p-3 md:p-4 rounded-2xl bg-black border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-4 flex items-center gap-3 md:gap-4">
                <div className="w-8 h-8 md:w-12 md:h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <ShieldAlert size={16} className={cn("md:hidden", isAnomaly ? "text-red-500 animate-pulse" : "text-emerald-500")} />
                  <ShieldAlert size={20} className={cn("hidden md:block", isAnomaly ? "text-red-500 animate-pulse" : "text-emerald-500")} />
                </div>
                <div className="flex flex-col gap-0.5 md:gap-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn("w-1.5 h-1.5 md:w-2 md:h-2 rounded-full animate-ping shrink-0", isAnomaly ? "bg-red-500" : "bg-emerald-500")} />
                    <span className="text-[9px] md:text-[10px] font-mono text-zinc-400 uppercase tracking-widest">Protocol Monitor</span>
                  </div>
                  <p className={cn("text-[10px] md:text-xs font-mono leading-relaxed", isAnomaly ? "text-red-400" : "text-emerald-400/70")}>
                    {getAnomaly()}
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-4 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-serif text-white">Recent Transactions</h3>
                  <ArrowRightLeft size={16} className="text-zinc-600" />
                </div>
                <div className="flex flex-col gap-2">
                  {filteredData.length === 0 ? (
                    <div className="py-8 text-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Transactions</div>
                  ) : (
                    filteredData.slice(0, 10).map((tx: any) => (
                      <div key={tx.id} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", tx.type === "income" ? "bg-emerald-500/10" : tx.type === "expense" ? "bg-red-500/10" : "bg-indigo-500/10")}>
                            <ArrowRightLeft size={12} className={tx.type === "income" ? "text-emerald-400" : tx.type === "expense" ? "text-red-400" : "text-indigo-400"} />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-mono text-zinc-300 truncate">{tx.description || tx.category || "Untitled"}</span>
                            <span className="text-[9px] font-mono text-zinc-600">{tx.date ? new Date(tx.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : ''}</span>
                          </div>
                        </div>
                        <span className={cn("text-[11px] md:text-xs font-mono font-bold shrink-0 ml-2 md:ml-4 text-right max-w-[130px] md:max-w-none truncate", tx.type === "income" ? "text-emerald-400" : tx.type === "expense" ? "text-red-400" : "text-indigo-400")}>
                          {tx.type === "income" ? "+" : tx.type === "expense" ? "−" : ""}{formatRupiah(tx.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {(() => {
                const rec = getInvestmentRecommendation();
                const accentMap: Record<string, { border: string; glow: string; text: string; iconBg: string }> = {
                  red:     { border: "border-red-500/30",      glow: "bg-red-500",      text: "text-red-500",     iconBg: "bg-red-500/10 border-red-500/20" },
                  emerald: { border: "border-emerald-500/30",  glow: "bg-emerald-500",  text: "text-emerald-500", iconBg: "bg-emerald-500/10 border-emerald-500/20" },
                  amber:   { border: "border-amber-500/30",    glow: "bg-amber-500",    text: "text-amber-500",   iconBg: "bg-amber-500/10 border-amber-500/20" },
                  sky:     { border: "border-sky-500/30",      glow: "bg-sky-500",      text: "text-sky-500",     iconBg: "bg-sky-500/10 border-sky-500/20" },
                };
                const a = accentMap[rec.accent] ?? accentMap.emerald;
                return (
                  <div className={cn("p-4 md:p-6 rounded-3xl bg-[#0a0a0a]/90 border shadow-2xl backdrop-blur-xl lg:col-span-4 flex flex-col gap-4 md:gap-6 transition-colors relative overflow-hidden", a.border)}>
                    {/* Glow */}
                    <div className={cn("absolute -top-24 -right-24 w-48 md:w-72 h-48 md:h-72 blur-[80px] md:blur-[120px] rounded-full opacity-20 pointer-events-none", a.glow)} />
                    <div className={cn("absolute top-0 left-4 md:left-8 right-4 md:right-8 h-[2px] rounded-full", a.glow)} />

                    {/* Top section */}
                    <div className="flex items-start md:items-center justify-between relative z-10">
                      <div className="flex items-start md:items-center gap-3">
                        <div className={cn("w-9 h-9 md:w-11 md:h-11 rounded-xl flex items-center justify-center border shrink-0", a.iconBg)}>
                          <Banknote size={16} className={cn("md:hidden", rec.iconColor)} />
                          <Banknote size={20} className={cn("hidden md:block", rec.iconColor)} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                            <h3 className="text-base md:text-lg font-serif text-white">Investment Recommendation</h3>
                            <span className={cn("text-[9px] md:text-[10px] font-mono font-bold px-1.5 md:px-2.5 py-0.5 md:py-1 rounded-md border", rec.badge)}>
                              {rec.profile}
                            </span>
                          </div>
                          <p className="text-[10px] md:text-[11px] font-mono text-zinc-500 mt-0.5">{rec.description}</p>
                        </div>
                      </div>
                      <div className={cn("hidden md:flex items-center gap-2 text-[9px] font-mono uppercase tracking-widest shrink-0 ml-2", a.text)}>
                        <TrendingUp size={14} />
                        <span>Personalized</span>
                      </div>
                    </div>

                    <p className="text-[11px] md:text-xs font-mono text-zinc-400 leading-relaxed max-w-3xl relative z-10">{rec.explanation}</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 relative z-10">
                      <div className="flex flex-col gap-3">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Crosshair size={12} /> Portfolio Allocation
                        </span>
                        <div className="flex flex-col gap-3">
                          {rec.allocation.map((item, i) => (
                            <div key={i} className="flex flex-col gap-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-mono text-zinc-300">{item.name}</span>
                                <span className="font-mono text-zinc-500">{item.pct}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                                <div className={cn("h-full rounded-full transition-all duration-700", item.color)} style={{ width: `${item.pct}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-3">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Lightbulb size={12} /> Actionable Tips
                        </span>
                        <div className="flex flex-col gap-1.5 md:gap-2">
                          {rec.actionTips.map((tip, i) => (
                            <div key={i} className="flex items-start gap-1.5 md:gap-2 bg-white/5 rounded-xl px-2.5 md:px-3 py-2 md:py-2.5 border border-white/5">
                              <AlertTriangle size={10} className={cn("md:hidden mt-0.5 shrink-0", rec.accent === "red" ? "text-red-400" : "text-emerald-500/70")} />
                              <AlertTriangle size={12} className={cn("hidden md:block mt-0.5 shrink-0", rec.accent === "red" ? "text-red-400" : "text-emerald-500/70")} />
                              <span className="text-[10px] md:text-[11px] font-mono text-zinc-400">{tip}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            </div>
          )}
        </div>
        </main>
      </div>
    </div>
  );
}
