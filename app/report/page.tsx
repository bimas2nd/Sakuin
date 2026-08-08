'use client';

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { useDataUpdated } from "@/components/quick-add-provider";
import {
  Activity, ArrowUpRight, ArrowDownRight, ArrowRightLeft, ShieldAlert,
  Calendar as CalIcon, Wallet, Crosshair, Radar, Fingerprint,
  Banknote, TrendingUp, AlertTriangle, Lightbulb, MousePointer2, Sparkles
} from "lucide-react";
import { cn, getLocalDateKey, getLocalMonthKey, getLocalWeekKey } from "@/lib/utils";
import { motion } from "framer-motion";

type TimeFilter = 'Daily' | 'Weekly' | 'Monthly' | 'All';
const FILTERS: TimeFilter[] = ['Daily', 'Weekly', 'Monthly', 'All'];

type ChartBucket = 'day' | 'week' | 'month';

const getCurrentWeek = () => getLocalWeekKey();

const getBucketKey = (d: Date, bucket: ChartBucket) => {
  if (bucket === 'month') return getLocalMonthKey(d);
  if (bucket === 'week') return getLocalWeekKey(d);
  return getLocalDateKey(d);
};

const getBucketStart = (d: Date, bucket: ChartBucket) => {
  if (bucket === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
  if (bucket === 'week') {
    const c = new Date(d);
    c.setHours(0, 0, 0, 0);
    c.setDate(c.getDate() + 3 - (c.getDay() + 6) % 7);
    c.setDate(c.getDate() - 3);
    return c;
  }
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

const formatBucketLabel = (d: Date, bucket: ChartBucket) => {
  if (bucket === 'month') return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
};

const LINE_CONFIGS = [
  { key: 'income', color: '#10b981', label: 'Income' },
  { key: 'expense', color: '#ef4444', label: 'Expense' },
  { key: 'transfer', color: '#6366f1', label: 'Transfer' },
];

interface ChartEntry {
  key: string;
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

const computeAnalytics = (data: any[], bucket: ChartBucket = 'day'): Analytics => {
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

    const bucketKey = getBucketKey(txDate, bucket);
    if (!chartMap[bucketKey]) chartMap[bucketKey] = { date: getBucketStart(txDate, bucket), income: 0, expense: 0, transfer: 0 };
    if (tx.type === "income") chartMap[bucketKey].income += amount;
    else if (tx.type === "expense") chartMap[bucketKey].expense += amount;
    else if (tx.type === "transfer") chartMap[bucketKey].transfer += amount;
  });

  const processMap = (map: Record<string, number>, total: number) => {
    return Object.keys(map).map(key => ({
      name: key,
      amount: map[key],
      percent: total === 0 ? 0 : Math.round((map[key] / total) * 100)
    })).sort((a, b) => b.amount - a.amount);
  };

  const chartData: ChartEntry[] = Object.keys(chartMap).sort().map(bucketKey => {
    const entry = chartMap[bucketKey];
    return {
      key: bucketKey,
      date: formatBucketLabel(entry.date, bucket),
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
  const mainRef = useRef<HTMLElement | null>(null);

  const [activeFilter, setActiveFilter] = useState<TimeFilter>('Monthly');
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey());
  const [selectedMonth, setSelectedMonth] = useState(getLocalMonthKey());
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeek());
  const [selectedWalletId, setSelectedWalletId] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedCategoryType, setSelectedCategoryType] = useState<"all" | "income" | "expense">("all");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});
  const [animKey, setAnimKey] = useState<string | null>(null);
  const [allocActive, setAllocActive] = useState<number | null>(null);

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

  useEffect(() => {
    fetchData();
  }, []);

  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const resetScroll = () => {
      window.scrollTo(0, 0);
      mainRef.current?.scrollTo(0, 0);
    };

    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    resetScroll();
    window.addEventListener("pageshow", resetScroll);
    window.addEventListener("load", resetScroll);
    const timeout = window.setTimeout(resetScroll, 100);
    return () => {
      window.removeEventListener("pageshow", resetScroll);
      window.removeEventListener("load", resetScroll);
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!isLoading && !hasLoadedOnceRef.current) {
      hasLoadedOnceRef.current = true;
      window.scrollTo(0, 0);
      mainRef.current?.scrollTo(0, 0);
    }
  }, [isLoading]);

  const handleFilterChange = (filter: TimeFilter) => {
    setActiveFilter(filter);
    setAnimKey(filter);
  };

  useDataUpdated(fetchData);

  const filteredData = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    return transactions.filter(tx => {
      if (!tx.date) return false;
      const txDateObj = new Date(tx.date);
      if (isNaN(txDateObj.getTime())) return false;

      const txDateStr = getLocalDateKey(txDateObj);

      if (activeFilter === 'Daily' && txDateStr !== selectedDate) return false;
      if (activeFilter === 'Weekly') {
        if (!selectedWeek) return true;
        if (getLocalWeekKey(txDateObj) !== selectedWeek) return false;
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

  const chartBucket: ChartBucket = activeFilter === 'Daily' || activeFilter === 'Monthly' ? 'day' : activeFilter === 'Weekly' ? 'week' : 'month';
  const analytics = useMemo(() => computeAnalytics(filteredData, chartBucket), [filteredData, chartBucket]);
  const overallAnalytics = useMemo(() => computeAnalytics(Array.isArray(transactions) ? transactions : []), [transactions]);

  const trendData = useMemo(() => {
    const txs = Array.isArray(transactions) ? transactions : [];
    const filtered = txs.filter((tx: any) => {
      if (selectedWalletId !== "all" && tx.walletId !== selectedWalletId) return false;
      if (selectedCategory !== "all" && tx.category !== selectedCategory) return false;
      if (selectedCategoryType !== "all" && tx.type !== selectedCategoryType) return false;
      return true;
    });
    const all = computeAnalytics(filtered, chartBucket).chartData;
    if (activeFilter === 'All') return all.slice(-12);
    if (activeFilter === 'Monthly') return all.filter(e => e.key.startsWith(selectedMonth));
    const anchorKey = activeFilter === 'Daily' ? selectedDate : selectedWeek;
    const idx = all.findIndex(e => e.key === anchorKey);
    if (idx === -1) return all;
    const win = activeFilter === 'Daily' ? 30 : 16;
    return all.slice(Math.max(0, idx - win + 1), idx + 1);
  }, [transactions, activeFilter, selectedDate, selectedWeek, selectedMonth, selectedWalletId, selectedCategory, selectedCategoryType, chartBucket]);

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
        if (!isNaN(d.getTime())) dates.add(getLocalDateKey(d));
      }
    });
    return Math.max(dates.size, 1);
  }, [transactions]);
  const overallAvgDailyExpense = overallAnalytics.totalExpense / overallDays;
  const overallRunwayDays = overallAvgDailyExpense > 0 ? Math.floor(netWorth / overallAvgDailyExpense) : Infinity;
  const overallSavingsRate = overallAnalytics.totalIncome > 0 ? (overallAnalytics.net / overallAnalytics.totalIncome) * 100 : (overallAnalytics.net < 0 ? -100 : 0);

  const filteredDays = useMemo(() => {
    if (!Array.isArray(filteredData)) return 1;
    const dates = new Set<string>();
    filteredData.forEach((tx: any) => {
      if (tx.date) {
        const d = new Date(tx.date);
        if (!isNaN(d.getTime())) dates.add(getLocalDateKey(d));
      }
    });
    return Math.max(dates.size, 1);
  }, [filteredData]);
  const filteredAvgDailyExpense = analytics.totalExpense / filteredDays;
  const filteredRunwayDays = filteredAvgDailyExpense > 0 ? Math.floor(netWorth / filteredAvgDailyExpense) : Infinity;
  const filteredSavingsRate = analytics.totalIncome > 0 ? (analytics.net / analytics.totalIncome) * 100 : (analytics.net < 0 ? -100 : 0);

  const ieRatio = analytics.totalExpense > 0 ? analytics.totalIncome / analytics.totalExpense : 99;
  const riskScore = useMemo(() => {
    const finite = (v: number) => (Number.isFinite(v) ? v : 0);
    const s = Math.min(Math.max(finite(filteredSavingsRate) / 30, 0), 1);
    const ie = Math.min(Math.max(finite(ieRatio - 1) / 2, 0), 1);
    const rw = Math.min(Math.max(finite(filteredRunwayDays) / 180, 0), 1);
    return s * 0.4 + ie * 0.35 + rw * 0.25;
  }, [filteredSavingsRate, ieRatio, filteredRunwayDays]);

  const topStats = useMemo<{
    largestExpense: { title: string; category: string; amount: number } | null;
    largestIncome: { title: string; category: string; amount: number } | null;
    topCategory: string | null;
    topCategoryAmount: number;
    transferAmount: number;
    transferCount: number;
  }>(() => {
    const txs = Array.isArray(filteredData) ? filteredData : [];
    let largestExpense: { title: string; category: string; amount: number } | null = null;
    let largestIncome: { title: string; category: string; amount: number } | null = null;
    const spendMap: Record<string, number> = {};
    let transferAmount = 0, transferCount = 0;

    txs.forEach((tx: any) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'expense') {
        if (!largestExpense || amt > largestExpense.amount) largestExpense = { title: tx.title || tx.category, category: tx.category, amount: amt };
        spendMap[tx.category] = (spendMap[tx.category] || 0) + amt;
      } else if (tx.type === 'income') {
        if (!largestIncome || amt > largestIncome.amount) largestIncome = { title: tx.title || tx.category, category: tx.category, amount: amt };
      } else if (tx.type === 'transfer') {
        transferAmount += amt;
        transferCount++;
      }
    });

    const topCategory = Object.keys(spendMap).sort((a, b) => spendMap[b] - spendMap[a])[0] || null;
    return {
      largestExpense,
      largestIncome,
      topCategory,
      topCategoryAmount: topCategory ? spendMap[topCategory] : 0,
      transferAmount,
      transferCount,
    };
  }, [filteredData]);

  const prevPeriodData = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return null;

    if (activeFilter === 'All') {
      const sorted = [...transactions].filter(tx => tx.date).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      if (sorted.length < 2) return null;
      const mid = Math.floor(sorted.length / 2);
      const older = sorted.slice(0, mid);
      return computeAnalytics(older);
    }

    const prevList: any[] = [];

    transactions.forEach(tx => {
      if (!tx.date) return;
      const d = new Date(tx.date);
      if (isNaN(d.getTime())) return;
      const s = getLocalDateKey(d);

      if (activeFilter === 'Daily') {
        const today = new Date(selectedDate);
        const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
        const yStr = getLocalDateKey(yesterday);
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
    if (analytics.expenseCategories.length > 0) {
      const topExpense = analytics.expenseCategories[0];
      if (topExpense.percent > 40) return `Warning: ~${topExpense.percent}% of funds are concentrated in [${topExpense.name.toUpperCase()}]. Review allocation.`;
    }
    return "SOC Audit: No structural anomalies detected. Financial perimeter secure.";
  };

  const isAnomaly = analytics.expenseCategories.length > 0 && analytics.expenseCategories[0].percent > 40;

  const getInvestmentRecommendation = () => {
    const ieRatio = analytics.totalExpense > 0 ? analytics.totalIncome / analytics.totalExpense : 99;
    const topCat = analytics.expenseCategories[0]?.name ?? null;
    const topCatPct = analytics.expenseCategories[0]?.percent ?? 0;

    const buildAllocation = (items: { name: string; pct: number; color: string; risk: number }[]) => {
      let out = items.map(it => ({ name: it.name, color: it.color, pct: it.pct * (1 + (it.risk - 0.5) * 2 * riskScore * 0.6) }));
      out = out.map(it => ({ ...it, pct: Math.max(it.pct, 5) }));
      const sum = out.reduce((a, b) => a + b.pct, 0);
      out = out.map(it => ({ ...it, pct: Math.round((it.pct / sum) * 100) }));
      const diff = 100 - out.reduce((a, b) => a + b.pct, 0);
      const maxIdx = out.reduce((maxI, b, i, arr) => (b.pct >= arr[maxI].pct ? i : maxI), 0);
      out[maxIdx].pct += diff;
      return out;
    };

    const issues: string[] = [];
    if (filteredSavingsRate < 5) issues.push("savings rate");
    if (filteredRunwayDays < 30) issues.push("runway");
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
        allocation: buildAllocation([
          { name: "Savings / Deposit", pct: 70, color: "bg-emerald-500", risk: 0 },
          { name: "Government Bonds", pct: 20, color: "bg-indigo-500", risk: 0.2 },
          { name: "Gold", pct: 10, color: "bg-amber-500", risk: 0.3 },
        ]),
      };
    }

    if (filteredSavingsRate < 15 || ieRatio < 1.5 || filteredRunwayDays < 90) {
      return {
        profile: "Conservative",
        accent: "emerald",
        badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
        iconColor: "text-emerald-400",
        description: "Capital preservation and liquidity first.",
        explanation: `Savings rate ${filteredSavingsRate.toFixed(1)}% and I/E ratio ${ieRatio.toFixed(2)}x indicate a low-risk profile. Focus on low-volatility instruments.`,
        actionTips: [
          "Allocate 10-15% of income for regular investment",
          "Maintain 3-6 months emergency fund",
          "Avoid high-risk instruments (penny stocks, crypto)",
        ],
        allocation: buildAllocation([
          { name: "Deposit / Government Bonds", pct: 45, color: "bg-emerald-500", risk: 0 },
          { name: "Money Market Funds", pct: 25, color: "bg-indigo-500", risk: 0.1 },
          { name: "Gold", pct: 15, color: "bg-amber-500", risk: 0.3 },
          { name: "Blue Chip Stocks", pct: 15, color: "bg-sky-500", risk: 0.6 },
        ]),
      };
    }

    if (filteredSavingsRate < 30 || ieRatio < 3 || filteredRunwayDays < 180) {
      return {
        profile: "Moderate",
        accent: "amber",
        badge: "bg-amber-500/10 text-amber-400 border-amber-500/30",
        iconColor: "text-amber-400",
        description: "Balance between growth and security.",
        explanation: `Savings rate ${filteredSavingsRate.toFixed(1)}% and I/E ratio ${ieRatio.toFixed(2)}x indicate a moderate risk profile. Suitable for long-term growth diversification.`,
        actionTips: [
          "Allocate 15-25% of income for investment",
          "Apply monthly dollar-cost averaging (DCA)",
          "Rebalance portfolio every 6 months",
        ],
        allocation: buildAllocation([
          { name: "Blue Chip Stocks", pct: 35, color: "bg-sky-500", risk: 0.8 },
          { name: "Corporate Bonds", pct: 25, color: "bg-indigo-500", risk: 0.4 },
          { name: "Balanced Mutual Funds", pct: 20, color: "bg-violet-500", risk: 0.7 },
          { name: "Gold / Precious Metals", pct: 10, color: "bg-amber-500", risk: 0.3 },
          { name: "Deposit", pct: 10, color: "bg-emerald-500", risk: 0 },
        ]),
      };
    }

    return {
      profile: "Growth",
      accent: "sky",
      badge: "bg-sky-500/10 text-sky-400 border-sky-500/30",
      iconColor: "text-sky-400",
      description: "Aggressive for long-term wealth accumulation.",
      explanation: `Savings rate ${filteredSavingsRate.toFixed(1)}% and I/E ratio ${ieRatio.toFixed(2)}x indicate an aggressive risk profile. Allocate heavily to high-growth instruments.`,
      actionTips: [
        "Allocate 25-35% of income for investment",
        "Focus on long-term growth (5-10 years)",
        "Be prepared for short-term market volatility",
      ],
      allocation: buildAllocation([
        { name: "Growth & Tech Stocks", pct: 50, color: "bg-sky-500", risk: 0.9 },
        { name: "Equity Mutual Funds", pct: 25, color: "bg-violet-500", risk: 0.8 },
        { name: "Crypto (BTC/ETH)", pct: 10, color: "bg-orange-500", risk: 1 },
        { name: "Gold", pct: 10, color: "bg-amber-500", risk: 0.4 },
        { name: "Bonds", pct: 5, color: "bg-indigo-500", risk: 0 },
      ]),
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

  const trendTotals = useMemo(() => {
    return trendData.reduce((acc, d) => {
      acc.in += Number(d.income) || 0;
      acc.out += Number(d.expense) || 0;
      acc.net += Number(d.net) || 0;
      return acc;
    }, { in: 0, out: 0, net: 0 });
  }, [trendData]);

  return (
    <div className="flex h-[100dvh] w-full bg-[#050505] text-white overflow-hidden overscroll-none font-sans relative flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">

      {/* TOP BAR */}
      <div className="flex shrink-0 border-b border-white/5 z-30">
        <div className="hidden md:flex w-64 self-stretch items-center px-8 bg-[#050505] border-r border-white/5">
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

            <div className="flex flex-col gap-2 md:gap-3 w-full min-w-0">
              <div className="flex flex-wrap items-center gap-2 md:gap-3 w-full lg:justify-end min-w-0">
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

              <div className="flex w-full lg:justify-end min-w-0">
                <div className="flex bg-black/50 border border-white/10 p-1 rounded-xl backdrop-blur-md shrink-0">
                  {FILTERS.map(filter => (
                    <button
                      key={filter} onClick={() => handleFilterChange(filter)}
                      className={cn(
                        "relative px-3 md:px-4 py-2 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all whitespace-nowrap z-10",
                        activeFilter === filter ? "text-emerald-400 font-bold" : "text-zinc-500 hover:text-zinc-300"
                      )}
                    >
                      {activeFilter === filter && (
                        <motion.div
                          layoutId="report-time-filter"
                          className="absolute inset-0 bg-white/10 rounded-lg border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.1)] -z-10"
                          initial={false}
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        />
                      )}
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
            </div>
        </header>
      </div>

      {/* CONTENT */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar hideLogo />

        <main ref={mainRef} className="flex-1 h-full overflow-y-auto overflow-x-hidden relative overscroll-none pb-16 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="hidden md:block fixed top-[-20%] left-[-10%] w-[500px] h-[500px] bg-emerald-900/10 blur-[120px] pointer-events-none rounded-full" />
          <div className="hidden md:block fixed bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-indigo-900/10 blur-[120px] pointer-events-none rounded-full" />

          <div className="p-4 md:p-6 lg:p-10 flex flex-col gap-4 md:gap-8 relative z-10 min-w-0 max-w-[1600px] mx-auto">

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 min-w-0 animate-pulse">
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6"><div className="w-24 h-3 bg-zinc-800 rounded" /><div className="w-36 h-8 bg-zinc-800 rounded" /></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col justify-between gap-6"><div className="w-24 h-3 bg-zinc-800 rounded" /><div className="w-36 h-8 bg-zinc-800 rounded" /></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-2 flex flex-col justify-between gap-6"><div className="flex items-center justify-between"><div className="w-32 h-3 bg-zinc-800 rounded" /><div className="w-24 h-3 bg-zinc-800 rounded" /></div><div className="flex items-end justify-between"><div><div className="w-40 h-8 bg-zinc-800 rounded" /><div className="w-20 h-3 bg-zinc-800 rounded mt-2" /></div><div className="text-right"><div className="w-16 h-6 bg-zinc-800 rounded" /><div className="w-24 h-3 bg-zinc-800 rounded mt-1" /></div></div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-2 flex flex-col"><div className="flex items-center justify-between mb-6"><div className="flex flex-col gap-2"><div className="w-36 h-5 bg-zinc-800 rounded" /><div className="w-24 h-3 bg-zinc-800 rounded" /></div></div><div className="flex-1 w-full min-h-[220px] bg-zinc-800/50 rounded-xl" /></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col"><div className="w-32 h-5 bg-zinc-800 rounded mb-6" /><div className="flex flex-col gap-4">{Array.from({length:4}).map((_,i)=><div key={i} className="flex flex-col gap-2"><div className="flex items-center justify-between"><div className="w-20 h-3 bg-zinc-800 rounded" /><div className="w-16 h-3 bg-zinc-800 rounded" /></div><div className="w-full h-1.5 bg-zinc-800 rounded" /></div>)}</div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 flex flex-col"><div className="w-32 h-5 bg-zinc-800 rounded mb-6" /><div className="flex flex-col gap-4">{Array.from({length:3}).map((_,i)=><div key={i} className="flex flex-col gap-2"><div className="flex items-center justify-between"><div className="w-20 h-3 bg-zinc-800 rounded" /><div className="w-16 h-3 bg-zinc-800 rounded" /></div><div className="w-full h-1.5 bg-zinc-800 rounded" /></div>)}</div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-4 flex flex-col gap-4"><div className="flex flex-wrap gap-x-6 gap-y-2">{Array.from({length:3}).map((_,i)=><div key={i} className="flex items-center gap-2"><div className="w-12 h-3 bg-zinc-800 rounded" /><div className="w-16 h-4 bg-zinc-800 rounded" /></div>)}</div></div>
              <div className="p-4 rounded-2xl bg-black border border-white/5 lg:col-span-4 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-zinc-800 shrink-0" /><div className="flex flex-col gap-2 flex-1"><div className="w-32 h-3 bg-zinc-800 rounded" /><div className="w-64 h-3 bg-zinc-800 rounded" /></div></div>
              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 lg:col-span-4 flex flex-col gap-4">{Array.from({length:3}).map((_,i)=><div key={i} className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-zinc-800 shrink-0" /><div className="flex flex-col gap-1.5 flex-1"><div className="w-48 h-3 bg-zinc-800 rounded" /><div className="w-32 h-3 bg-zinc-800 rounded" /></div></div>)}</div>
            </div>
          ) : (
            <div
              key={activeFilter}
              className={cn("min-w-0", animKey === activeFilter && "sakuin-content-in")}
            >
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
                    Savings Rate: {filteredSavingsRate.toFixed(1)}%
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

              <div className="p-5 md:p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-2 flex flex-col min-w-0 overflow-hidden">
                <div className="flex items-center justify-between gap-3 mb-3 md:mb-4">
                  <div className="flex flex-col gap-1 min-w-0">
                    <h3 className="text-base md:text-lg font-serif text-white">Cash Flow Trends</h3>
                    <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest truncate">
                      {trendData.length > 0 ? `${trendData[0].date} – ${trendData[trendData.length - 1].date}` : "Income · Expense · Transfer"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] font-mono text-zinc-400 uppercase tracking-widest shrink-0 border border-white/10 bg-black/40 rounded-full px-2.5 py-1">
                    <MousePointer2 size={11} className="text-emerald-500/90" />
                    Hover / Tap
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-4 md:mb-5 min-w-0">
                  <div className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2 flex flex-col gap-0.5 min-w-0">
                    <span className="text-[8px] md:text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Total In</span>
                    <span className="text-sm md:text-base font-mono font-bold text-emerald-400 truncate">{formatRupiah(trendTotals.in)}</span>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2 flex flex-col gap-0.5 min-w-0">
                    <span className="text-[8px] md:text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Total Out</span>
                    <span className="text-sm md:text-base font-mono font-bold text-red-400 truncate">{formatRupiah(trendTotals.out)}</span>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2 flex flex-col gap-0.5 min-w-0">
                    <span className="text-[8px] md:text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Net</span>
                    <span className={cn("text-sm md:text-base font-mono font-bold truncate", trendTotals.net >= 0 ? "text-zinc-100" : "text-red-400")}>
                      {trendTotals.net >= 0 ? "+" : "-"}{formatRupiah(Math.abs(trendTotals.net))}
                    </span>
                  </div>
                </div>

                <div
                  className="flex-1 w-full min-h-[200px] md:min-h-[230px] overflow-hidden relative cursor-crosshair"
                  onMouseLeave={() => setHoverIdx(null)}
                  onPointerLeave={() => setHoverIdx(null)}
                >
                  {trendData.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Data Available</div>
                  ) : (() => {
                    const data = trendData;
                    const w = 800; const h = 240; const padX = 56; const padTop = 16; const padBottom = 30;
                    const chartW = w - padX * 2; const chartH = h - padTop - padBottom;

                    const visibleLineConfigs = LINE_CONFIGS.filter(l => !hiddenSeries[l.key]);
                    const allVals = data.flatMap(d => visibleLineConfigs.map(l => (d as any)[l.key]));
                    const maxVal = Math.max(...allVals, 1);
                    const scaleY = (v: number) => padTop + chartH - (v / maxVal) * chartH;
                    const scaleX = (i: number) => padX + (i / Math.max(data.length - 1, 1)) * chartW;

                    const fmtCompact = (v: number) => {
                      const neg = v < 0 ? '-' : '';
                      const a = Math.abs(v);
                      if (a >= 1e12) return `${neg}Rp ${(a / 1e12).toLocaleString('id-ID', { maximumFractionDigits: 1 })} T`;
                      if (a >= 1e9) return `${neg}Rp ${(a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 })} B`;
                      if (a >= 1e6) return `${neg}Rp ${(a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
                      if (a >= 1e3) return `${neg}Rp ${(a / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 })} K`;
                      return `${neg}Rp ${a}`;
                    };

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

                    return (
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
                        <defs>
                          {LINE_CONFIGS.map(l => (
                            <linearGradient key={l.key} id={`area-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={l.color} stopOpacity="0.25" />
                              <stop offset="100%" stopColor={l.color} stopOpacity="0.01" />
                            </linearGradient>
                          ))}
                        </defs>

                        {[0, 0.5, 1].map(t => {
                          const v = maxVal * t;
                          return (
                            <g key={`grid-${t}`}>
                              <line x1={padX} y1={scaleY(v)} x2={padX + chartW} y2={scaleY(v)} stroke="white" strokeOpacity={t === 0 ? "0.18" : "0.07"} strokeWidth={t === 0 ? 1.5 : 1} />
                              <text x={padX - 10} y={scaleY(v) + 3.5} textAnchor="end" fill="#a1a1aa" fontSize="10" fontFamily="mono" fontWeight="bold">
                                {fmtCompact(v)}
                              </text>
                            </g>
                          );
                        })}

                        {visibleLineConfigs.map(l => {
                          const p = pts(l.key);
                          return <path key={`area-${l.key}`} d={smoothArea(p)} fill={`url(#area-${l.key})`} />;
                        })}

                        {visibleLineConfigs.map(l => {
                          const p = pts(l.key);
                          return <path key={`glow-${l.key}`} d={smoothPath(p)} fill="none" stroke={l.color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.12" />;
                        })}

                        {visibleLineConfigs.map(l => {
                          const p = pts(l.key);
                          return <path key={`line-${l.key}`} d={smoothPath(p)} fill="none" stroke={l.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />;
                        })}

                        {visibleLineConfigs.map(l => {
                          const p = pts(l.key);
                          return p.map((pt, i) => (
                            <circle key={`dot-${l.key}-${i}`} cx={pt.x} cy={pt.y} r="2.5" fill={l.color} stroke="#030303" strokeWidth="1.2" />
                          ));
                        })}

                        {visibleLineConfigs.map(l => {
                          const p = pts(l.key);
                          const end = p[p.length - 1];
                          if (!end) return null;
                          const rightSide = end.x > w - padX - 62;
                          const lastVal = (data[data.length - 1] as unknown as Record<string, number>)[l.key] as number;
                          return (
                            <text key={`end-${l.key}`} x={rightSide ? end.x - 8 : end.x + 8} y={end.y + 3.5}
                              textAnchor={rightSide ? "end" : "start"} fill={l.color} fontSize="9.5" fontFamily="mono" fontWeight="bold">
                              {fmtCompact(lastVal)}
                            </text>
                          );
                        })}

                        {hoverIdx !== null && (() => {
                          const cx = scaleX(hoverIdx);
                          const rightSide = hoverIdx > data.length * 0.6;
                          const rows = visibleLineConfigs.length;
                          const tooltipH = 32 + rows * 20 + 26;
                          const netVal = (data[hoverIdx] as any).net as number;
                          const tooltipX = Math.max(padX, Math.min(rightSide ? cx - 195 : cx + 12, w - 202));
                          return (
                            <g>
                              <line x1={cx} y1={padTop} x2={cx} y2={padTop + chartH} stroke="white" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3,3" />
                              {visibleLineConfigs.map(l => {
                                const val = (data[hoverIdx] as any)[l.key] as number;
                                return (
                                  <g key={`dot-${l.key}`}>
                                    <circle cx={cx} cy={scaleY(val)} r="7" fill={l.color} opacity="0.25" />
                                    <circle cx={cx} cy={scaleY(val)} r="4" fill={l.color} stroke="#030303" strokeWidth="2" />
                                  </g>
                                );
                              })}
                              <rect x={tooltipX} y={padTop + 2} width="190" height={tooltipH} rx="10" fill="#131313" fillOpacity="0.98" stroke="white" strokeOpacity="0.18" />
                              <text x={tooltipX + 12} y={padTop + 18} fill="#e4e4e7" fontSize="10" fontFamily="mono" fontWeight="bold">{data[hoverIdx].date}</text>
                              {visibleLineConfigs.map((l, idx) => (
                                <g key={l.key}>
                                  <rect x={tooltipX + 12} y={padTop + 30 + idx * 20} width="8" height="8" rx="2" fill={l.color} />
                                  <text x={tooltipX + 26} y={padTop + 37 + idx * 20} fill="#a1a1aa" fontSize="9.5" fontFamily="mono">{l.label}</text>
                                  <text x={tooltipX + 178} y={padTop + 37 + idx * 20} fill="white" fontSize="9.5" fontFamily="mono" textAnchor="end" fontWeight="bold">{formatRupiah((data[hoverIdx] as any)[l.key] as number)}</text>
                                </g>
                              ))}
                              <line x1={tooltipX + 12} y1={padTop + 32 + rows * 20} x2={tooltipX + 178} y2={padTop + 32 + rows * 20} stroke="white" strokeOpacity="0.12" />
                              <g>
                                <text x={tooltipX + 26} y={padTop + 47 + rows * 20} fill="#a1a1aa" fontSize="9.5" fontFamily="mono">Net</text>
                                <text x={tooltipX + 178} y={padTop + 47 + rows * 20} fill={netVal >= 0 ? "#34d399" : "#f87171"} fontSize="9.5" fontFamily="mono" textAnchor="end" fontWeight="bold">{formatRupiah(netVal)}</text>
                              </g>
                            </g>
                          );
                        })()}

                        {data.map((d, i) => (
                          <rect key={`hit-${i}`} x={scaleX(i) - 12} y={padTop} width={24} height={chartH} fill="transparent"
                            onPointerEnter={() => setHoverIdx(i)}
                            onPointerLeave={() => setHoverIdx(null)}
                            onPointerDown={() => setHoverIdx(i)}
                          />
                        ))}

                        {data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 6)) === 0 || i === data.length - 1).map(d => {
                          const idx = data.indexOf(d);
                          return (
                            <text key={`x-${idx}`} x={scaleX(idx)} y={h - 8} textAnchor="middle" fill="#a1a1aa" fontSize="9.5" fontFamily="mono">
                              {d.date}
                            </text>
                          );
                        })}
                      </svg>
                    );
                  })()}
                </div>

                <div className="flex items-center justify-center gap-5 md:gap-6 mt-4 pt-3 border-t border-white/5">
                  {LINE_CONFIGS.map(l => {
                    const hidden = !!hiddenSeries[l.key];
                    return (
                      <button
                        key={l.key}
                        onClick={() => setHiddenSeries(prev => ({ ...prev, [l.key]: !prev[l.key] }))}
                        className="flex items-center gap-1.5 cursor-pointer select-none group"
                        aria-label={`Toggle ${l.label} line`}
                      >
                        <span
                          className={cn("w-2 h-2 rounded-full transition-all", hidden && "opacity-30")}
                          style={{ backgroundColor: l.color, boxShadow: hidden ? 'none' : `0 0 5px ${l.color}` }}
                        />
                        <span className={cn("text-[9px] font-mono uppercase tracking-wider transition-colors", hidden ? "text-zinc-700 line-through" : "text-zinc-500 group-hover:text-zinc-300")}>
                          {l.label}
                        </span>
                      </button>
                    );
                  })}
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

              <div className="p-6 rounded-3xl bg-[#0a0a0a]/80 border border-white/5 shadow-xl backdrop-blur-xl lg:col-span-4 flex flex-col gap-5">
                <div className="flex items-center gap-3">
                  <TrendingUp size={16} className="text-emerald-500" />
                  <h3 className="text-sm font-serif text-white">Extreme Audit</h3>
                  <span className="text-[9px] font-mono text-zinc-600 tracking-wider ml-1">Largest transactions & concentration</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] border border-white/5 p-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/10 flex items-center justify-center shrink-0"><ArrowUpRight size={16} className="text-red-400" /></div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Largest Expense</span>
                      <span className="text-sm md:text-base font-serif text-white truncate">{topStats.largestExpense ? formatRupiah(topStats.largestExpense.amount) : "-"}</span>
                      <span className="text-[10px] font-mono text-zinc-500 truncate">{topStats.largestExpense ? `${topStats.largestExpense.title} · ${topStats.largestExpense.category}` : "No expense data"}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] border border-white/5 p-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/10 flex items-center justify-center shrink-0"><ArrowDownRight size={16} className="text-emerald-400" /></div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Largest Income</span>
                      <span className="text-sm md:text-base font-serif text-white truncate">{topStats.largestIncome ? formatRupiah(topStats.largestIncome.amount) : "-"}</span>
                      <span className="text-[10px] font-mono text-zinc-500 truncate">{topStats.largestIncome ? `${topStats.largestIncome.title} · ${topStats.largestIncome.category}` : "No income data"}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] border border-white/5 p-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/10 flex items-center justify-center shrink-0"><Crosshair size={16} className="text-amber-400" /></div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Top Spend Category</span>
                      <span className="text-sm md:text-base font-serif text-white truncate">{topStats.topCategory || "-"}</span>
                      <span className="text-[10px] font-mono text-zinc-500 truncate">{topStats.topCategory ? formatRupiah(topStats.topCategoryAmount) : "No expense data"}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] border border-white/5 p-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/10 flex items-center justify-center shrink-0"><ArrowRightLeft size={16} className="text-indigo-400" /></div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Transfers</span>
                      <span className="text-sm md:text-base font-serif text-white truncate">{formatRupiah(topStats.transferAmount)}</span>
                      <span className="text-[10px] font-mono text-zinc-500 truncate">{topStats.transferCount > 0 ? `${topStats.transferCount} transfer${topStats.transferCount > 1 ? "s" : ""}` : "No transfer data"}</span>
                    </div>
                  </div>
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
                  if (parts.length === 2 && label.includes('-W')) return parts[1];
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
                    return { current: selectedDate, prev: getLocalDateKey(d) };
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
                  <Link href="/transactions" className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-emerald-400 transition-colors shrink-0 ml-2">
                    View All <ArrowUpRight size={11} />
                  </Link>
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
                            <span className="text-xs font-mono text-zinc-300 truncate">{tx.title || tx.category || "Untitled"}</span>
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

                const colorHex: Record<string, string> = {
                  "bg-emerald-500": "#10b981",
                  "bg-indigo-500": "#6366f1",
                  "bg-amber-500": "#f59e0b",
                  "bg-sky-500": "#0ea5e9",
                  "bg-violet-500": "#8b5cf6",
                  "bg-orange-500": "#f97316",
                };

                const ieRatio = analytics.totalExpense > 0 ? analytics.totalIncome / analytics.totalExpense : 99;
                const topCat = analytics.expenseCategories[0]?.name ?? null;
                const topCatPct = analytics.expenseCategories[0]?.percent ?? 0;

                const signals = [
                  {
                    label: "Savings Rate",
                    value: `${filteredSavingsRate.toFixed(1)}%`,
                    good: filteredSavingsRate >= 15,
                    text: filteredSavingsRate >= 15
                      ? `You save ${filteredSavingsRate.toFixed(1)}% of your income — above the 15% target.`
                      : `You save ${filteredSavingsRate.toFixed(1)}% of your income — below the 15% target, so there isn't much left over for risky bets.`,
                  },
                  {
                    label: "Runway",
                    value: `${filteredRunwayDays.toLocaleString("id-ID")} days`,
                    good: filteredRunwayDays >= 90,
                    text: filteredRunwayDays >= 90
                      ? `Your cash covers ${filteredRunwayDays.toLocaleString("id-ID")} days of expenses — a healthy 3+ month buffer.`
                      : `Your cash covers ${filteredRunwayDays.toLocaleString("id-ID")} days of expenses — under 3 months, so keeping money liquid matters most.`,
                  },
                  {
                    label: "Income vs Spending",
                    value: `${ieRatio.toFixed(2)}x`,
                    good: ieRatio >= 1.5,
                    text: ieRatio >= 1.5
                      ? `You earn ${ieRatio.toFixed(2)}x what you spend — a genuine monthly surplus.`
                      : `You earn ${ieRatio.toFixed(2)}x what you spend — most of your income goes straight back out.`,
                  },
                  {
                    label: "Net Liquidity",
                    value: formatRupiah(netWorth),
                    good: netWorth >= 0,
                    text: netWorth >= 0
                      ? `After all wallets, your balance is ${formatRupiah(netWorth)} — a positive position.`
                      : `After all wallets, your balance is ${formatRupiah(netWorth)} — currently in the red.`,
                  },
                  {
                    label: "Top Expense",
                    value: topCat ? `${topCat} ${topCatPct.toFixed(0)}%` : "—",
                    good: topCatPct <= 50,
                    text: !topCat
                      ? "Not enough expense data yet — this signal stays neutral."
                      : topCatPct <= 50
                        ? `Your biggest category is ${topCat} at ${topCatPct.toFixed(0)}% of spending — still diversified.`
                        : `${topCat} alone is ${topCatPct.toFixed(0)}% of spending — very concentrated.`,
                  },
                ];
                const healthyCount = signals.filter(s => s.good).length;

                return (
                  <div className={cn("p-4 md:p-6 rounded-3xl bg-[#0a0a0a]/90 border shadow-2xl backdrop-blur-xl lg:col-span-4 flex flex-col gap-4 md:gap-5 transition-colors relative overflow-hidden", a.border)}>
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

                    {/* How Sakuin decided */}
                    <div className="relative z-10 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Radar size={12} className={a.text} /> How Sakuin decided
                        </span>
                        <span className={cn("text-[9px] font-mono uppercase tracking-widest", healthyCount === 5 ? "text-emerald-400" : healthyCount >= 3 ? "text-amber-400" : "text-red-400")}>
                          {healthyCount}/5 signals healthy
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        {signals.map(s => (
                          <div key={s.label} className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2 min-w-0">
                            <span className={cn("w-2 h-2 rounded-full shrink-0", s.good ? "bg-emerald-400 shadow-[0_0_6px_#10b981]" : "bg-red-400 shadow-[0_0_6px_#ef4444]")} />
                            <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest shrink-0 w-28">{s.label}</span>
                            <span className={cn("text-[10px] md:text-[11px] font-mono leading-relaxed min-w-0", s.good ? "text-zinc-400" : "text-red-300/90")}>
                              {s.text}
                            </span>
                            <span className="text-[10px] md:text-xs font-mono font-bold text-white shrink-0 ml-auto pl-2">{s.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Conclusion */}
                    <div className="relative z-10 flex items-center gap-2.5 rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2.5">
                      <Radar size={14} className={cn("shrink-0", a.text)} />
                      <p className="text-[10px] md:text-[11px] font-mono text-zinc-300 leading-relaxed">
                        Based on these signals, Sakuin classifies you as <span className={cn("font-bold", a.text)}>{rec.profile}</span>.
                        {rec.profile === "Needs Improvement"
                          ? " First fix your fundamentals before investing — protect what you already have."
                          : rec.profile === "Conservative"
                            ? " Keep it safe: liquidity and capital protection come first."
                            : rec.profile === "Moderate"
                              ? " A balanced mix of growth and safety fits your situation."
                              : " Your numbers support taking on growth for the long run."}
                      </p>
                    </div>

                    {/* Portfolio + Tips */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 relative z-10">
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                            <Crosshair size={12} /> Portfolio Allocation
                          </span>
                          <span className={cn("text-[8px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded-md border shrink-0", a.border, a.text)}>
                            From your habits
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0 w-28 h-28 sm:w-32 sm:h-32">
                            <svg viewBox="0 0 140 140" className="w-full h-full">
                              <g transform="rotate(-90 70 70)">
                                <circle cx="70" cy="70" r="58" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="14" />
                                {(() => {
                                  const r = 58;
                                  const C = 2 * Math.PI * r;
                                  let acc = 0;
                                  return rec.allocation.map((item, i) => {
                                    const frac = item.pct / 100;
                                    const seg = (
                                      <circle
                                        key={i}
                                        cx="70"
                                        cy="70"
                                        r={r}
                                        fill="none"
                                        stroke={colorHex[item.color] ?? "#71717a"}
                                        strokeWidth={allocActive === null || allocActive === i ? 14 : 5}
                                        strokeDasharray={`${Math.max(frac * C - 2, 0)} ${C}`}
                                        strokeDashoffset={-acc * C}
                                        strokeLinecap="butt"
                                        opacity={allocActive === null || allocActive === i ? 1 : 0.25}
                                        className="transition-all duration-300 cursor-pointer"
                                        onMouseEnter={() => setAllocActive(i)}
                                        onMouseLeave={() => setAllocActive(null)}
                                      />
                                    );
                                    acc += frac;
                                    return seg;
                                  });
                                })()}
                              </g>
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                              <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-widest">target</span>
                              <span className="text-lg font-serif text-white">100%</span>
                            </div>
                          </div>

                          <div className="flex flex-col gap-1 w-full min-w-0">
                            {rec.allocation.map((item, i) => (
                              <div
                                key={i}
                                onMouseEnter={() => setAllocActive(i)}
                                onMouseLeave={() => setAllocActive(null)}
                                className={cn("flex items-center gap-2 rounded-lg px-2 py-1 border transition-all duration-200 cursor-default",
                                  allocActive === i ? "bg-white/[0.06] border-white/15" : "bg-white/[0.02] border-white/5")}
                              >
                                <span className={cn("w-2 h-2 rounded-full shrink-0", item.color)} />
                                <span className="text-[11px] font-mono text-zinc-300 min-w-0 truncate flex-1">{item.name}</span>
                                <span className={cn("text-[11px] font-mono font-bold tabular-nums", allocActive === i ? "text-white" : "text-zinc-400")}>
                                  {item.pct}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2.5 flex flex-col gap-2">
                          <div className="flex items-center gap-1.5">
                            <Sparkles size={11} className={a.text} />
                            <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-widest">Not random — computed from your habits</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: "Savings", value: `${filteredSavingsRate.toFixed(1)}%`, good: filteredSavingsRate >= 15 },
                              { label: "Income/Spend", value: `${ieRatio.toFixed(2)}x`, good: ieRatio >= 1.5 },
                              { label: "Runway", value: Number.isFinite(filteredRunwayDays) ? `${filteredRunwayDays.toLocaleString("id-ID")}d` : "∞d", good: filteredRunwayDays >= 90 },
                            ].map(c => (
                              <div key={c.label} className="flex items-center gap-1.5 rounded-md bg-white/[0.04] border border-white/5 px-1.5 py-1">
                                <span className={cn("w-1.5 h-1.5 rounded-full", c.good ? "bg-emerald-400 shadow-[0_0_5px_#10b981]" : "bg-red-400 shadow-[0_0_5px_#ef4444]")} />
                                <span className="text-[9px] font-mono text-zinc-500">{c.label}</span>
                                <span className="text-[9px] font-mono font-bold text-zinc-200">{c.value}</span>
                              </div>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest shrink-0 w-14">Risk</span>
                            <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div className={cn("h-full rounded-full transition-all duration-700", a.glow)} style={{ width: `${Math.round(riskScore * 100)}%` }} />
                            </div>
                            <span className={cn("text-[9px] font-mono shrink-0", a.text)}>
                              {riskScore < 0.33 ? "Low" : riskScore < 0.66 ? "Balanced" : "High"}
                            </span>
                          </div>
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

                    <p className="text-[8px] font-mono text-zinc-600 uppercase tracking-widest relative z-10">Auto-generated from your transaction data &middot; not financial advice</p>
                  </div>
                );
              })()}

            </div>
            </div>
          )}
        </div>
        </main>
      </div>
    </div>
  );
}
