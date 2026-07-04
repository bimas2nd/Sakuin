'use client';

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { 
  PieChart, TrendingDown, TrendingUp, AlertTriangle, 
  Activity, Zap, CalendarDays, ArrowUpRight, ArrowDownRight, 
  Loader2, ShieldAlert, Timer, Calendar as CalIcon, CheckCircle, AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

type TimeFilter = 'Harian' | 'Mingguan' | 'Bulanan' | 'Semua';
const FILTERS: TimeFilter[] = ['Harian', 'Mingguan', 'Bulanan', 'Semua'];

const getCurrentWeek = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const week1 = new Date(d.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  return `${d.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
};

export default function AnalyticsPage() {
  const { data: session } = useSession();
  
  const [transactions, setTransactions] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [activeFilter, setActiveFilter] = useState<TimeFilter>('Bulanan');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]); 
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); 
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeek()); 

  // 1. TARIK DATA
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [resTx, resWallet] = await Promise.all([
          fetch("/api/transactions", { cache: "no-store" }),
          fetch("/api/wallets", { cache: "no-store" })
        ]);
        
        if (resTx.ok) setTransactions(await resTx.json());
        if (resWallet.ok) setWallets(await resWallet.json());
      } catch (error) {
        console.error("Gagal narik data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // 2. LOGIKA FILTER WAKTU SAKTI
  const filteredData = useMemo(() => {
    return transactions.filter(tx => {
      const txDateObj = new Date(tx.date);
      const txDateStr = txDateObj.toISOString().split('T')[0];

      if (activeFilter === 'Harian') {
        return txDateStr === selectedDate;
      }
     if (activeFilter === 'Mingguan') {
        if (!selectedWeek) return true;
        const [y, w] = selectedWeek.split('-W');
        
        const d = new Date(txDateObj);
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
        
        // POSISI WEEK1 DIPINDAH KE ATAS SINI BOS!
        const week1 = new Date(d.getFullYear(), 0, 4); 
        
        // BARU DIPAKAI BUAT NGITUNG DI BAWAHNYA
        const txWeekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
        
        return d.getFullYear() === parseInt(y) && txWeekNum === parseInt(w);
      }
      if (activeFilter === 'Bulanan') {
        return txDateStr.startsWith(selectedMonth);
      }
      return true; 
    });
  }, [transactions, activeFilter, selectedDate, selectedMonth, selectedWeek]);

  // 3. MESIN ANALITIK 
  const analytics = useMemo(() => {
    let income = 0;
    let expense = 0;
    const expenseMap: Record<string, number> = {};
    const incomeMap: Record<string, number> = {};
    const chartMap: Record<string, { in: number, out: number }> = {};

    filteredData.forEach((tx) => {
      if (tx.type === "income") {
        income += tx.amount;
        incomeMap[tx.category] = (incomeMap[tx.category] || 0) + tx.amount;
      } else {
        expense += tx.amount;
        expenseMap[tx.category] = (expenseMap[tx.category] || 0) + tx.amount;
      }

      const dateStr = new Date(tx.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      if (!chartMap[dateStr]) chartMap[dateStr] = { in: 0, out: 0 };
      if (tx.type === "income") chartMap[dateStr].in += tx.amount;
      else chartMap[dateStr].out += tx.amount;
    });

    const processMap = (map: Record<string, number>, total: number) => {
      return Object.keys(map).map(key => ({
        name: key,
        amount: map[key],
        percent: total === 0 ? 0 : Math.round((map[key] / total) * 100)
      })).sort((a, b) => b.amount - a.amount);
    };

    const chartData = Object.keys(chartMap).map(date => ({
      date, Pemasukan: chartMap[date].in, Pengeluaran: chartMap[date].out
    }));

    return {
      totalIncome: income,
      totalExpense: expense,
      net: income - expense,
      expenseCategories: processMap(expenseMap, expense),
      incomeCategories: processMap(incomeMap, income),
      chartData
    };
  }, [filteredData]);

  // 4. SISA NAPAS RUNWAY
  const totalAssets = wallets.filter(w => !['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + curr.balance, 0);
  const totalDebts = wallets.filter(w => ['Paylater', 'Kartu Kredit'].includes(w.type)).reduce((acc, curr) => acc + curr.balance, 0);
  const netWorth = totalAssets - totalDebts;

  const daysInFilter = activeFilter === 'Harian' ? 1 : activeFilter === 'Mingguan' ? 7 : activeFilter === 'Bulanan' ? 30 : 90;
  const avgDailyExpense = analytics.totalExpense / daysInFilter;
  const runwayDays = avgDailyExpense > 0 ? Math.floor(netWorth / avgDailyExpense) : 999;

  // 5. STATUS KESEHATAN FINANSIAL (PREMIUM & GENERAL)
  const getFinancialHealth = () => {
    const rate = analytics.totalIncome === 0 ? -1 : (analytics.net / analytics.totalIncome) * 100;
    if (rate >= 50) return { name: "Sangat Sehat", desc: "Plafon keuangan aman, surplus dana melimpah untuk investasi.", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", icon: <CheckCircle size={32} className="text-emerald-400" /> };
    if (rate >= 20) return { name: "Stabil", desc: "Aliran dana seimbang dan terarah dengan baik.", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20", icon: <TrendingUp size={32} className="text-blue-400" /> };
    if (rate >= 0) return { name: "Waspada", desc: "Sisa ruang napas tipis. Harap batasi transaksi non-esensial.", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", icon: <AlertCircle size={32} className="text-amber-400" /> };
    return { name: "Kritis", desc: "Defisit finansial terdeteksi. Pengeluaran melampaui total pemasukan harian.", color: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/20", icon: <ShieldAlert size={32} className="text-red-500" /> };
  };
  const financialHealth = getFinancialHealth();

  // 6. ANOMALI THREAT
  const getAnomaly = () => {
    if (analytics.expenseCategories.length > 0) {
      const topExpense = analytics.expenseCategories[0];
      if (topExpense.percent > 40) return `🚨 ANOMALI: sekitar ${topExpense.percent}% alokasi dana kesedot habis cuma untuk sektor "${topExpense.name}".`;
    }
    return "Sistem aman. Tidak ada indikasi kebocoran dana struktural.";
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white overflow-hidden font-sans relative">
      <Sidebar />

      <main className="flex-1 flex flex-col h-screen overflow-y-auto relative [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-white/[0.02] blur-[150px] pointer-events-none -z-10" />

        {/* HEADER */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 px-6 lg:px-10 py-8 border-b border-white/5 sticky top-0 bg-[#050505]/80 backdrop-blur-xl z-20">
          <div className="flex flex-col gap-1.5 shrink-0">
            <h1 className="text-3xl font-serif text-zinc-100 tracking-tight">
              Analisis <span className="text-zinc-500 italic">Keuangan.</span>
            </h1>
            <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <PieChart size={12} className="text-zinc-500" /> Audit Aliran Dana
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex bg-[#0a0a0a] border border-white/5 p-1 rounded-2xl shadow-xl overflow-x-auto max-w-[90vw] [&::-webkit-scrollbar]:hidden">
              {FILTERS.map(filter => (
                <button
                  key={filter} onClick={() => setActiveFilter(filter)}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all whitespace-nowrap",
                    activeFilter === filter ? "bg-white text-black font-bold shadow-[0_0_15px_rgba(255,255,255,0.2)]" : "text-zinc-500 hover:text-zinc-300 hover:bg-white/5"
                  )}
                >
                  <CalendarDays size={14} className={activeFilter === filter ? "text-black" : "text-zinc-600"} />
                  {filter}
                </button>
              ))}
            </div>

            {activeFilter !== 'Semua' && (
              <div className="flex items-center gap-3 bg-[#0a0a0a] border border-white/10 px-4 py-2.5 rounded-2xl shadow-xl hover:border-zinc-500 transition-colors">
                <CalIcon size={16} className="text-zinc-500" />
                {activeFilter === 'Harian' && <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer" />}
                {activeFilter === 'Mingguan' && <input type="week" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)} className="bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer" />}
                {activeFilter === 'Bulanan' && <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="bg-transparent text-xs font-mono text-white outline-none [color-scheme:dark] cursor-pointer" />}
              </div>
            )}
          </div>
        </header>

        <div className="p-6 lg:p-10 flex flex-col gap-8 pb-24">
          
          {/* --- TOP SECTION --- */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            
            {/* HEALTH SCORE CARD */}
            <div className={cn("p-6 rounded-3xl border flex flex-col justify-between shadow-xl relative overflow-hidden group", financialHealth.bg, financialHealth.border)}>
              <div className="absolute -top-10 -right-10 w-32 h-32 blur-[50px] opacity-30 bg-current pointer-events-none transition-transform duration-700 group-hover:scale-150" />
              <div className="flex items-center gap-2 mb-6 relative z-10">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">Health Index</span>
              </div>
              <div className="relative z-10">
                <div className="mb-4">{financialHealth.icon}</div>
                <h2 className={cn("text-2xl font-serif tracking-tight mb-2", financialHealth.color)}>{financialHealth.name}</h2>
                <p className="text-xs text-zinc-400 leading-relaxed font-light">{financialHealth.desc}</p>
              </div>
            </div>

            {/* RINGKASAN SALDO KANAN */}
            <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-center gap-4 shadow-xl">
                <div className="flex items-center gap-2 text-zinc-500">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center"><ArrowDownRight size={16} className="text-emerald-500" /></div>
                  <span className="text-[10px] font-mono uppercase tracking-widest">Pemasukan</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-serif text-white">{formatRupiah(analytics.totalIncome)}</h2>
              </div>
              
              <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-center gap-4 shadow-xl">
                <div className="flex items-center gap-2 text-zinc-500">
                  <div className="w-8 h-8 rounded-full bg-red-500/10 flex items-center justify-center"><ArrowUpRight size={16} className="text-red-500" /></div>
                  <span className="text-[10px] font-mono uppercase tracking-widest">Pengeluaran</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-serif text-zinc-300">{formatRupiah(analytics.totalExpense)}</h2>
              </div>

              <div className="p-6 rounded-3xl bg-black border border-white/10 flex flex-col justify-center gap-4 shadow-xl relative group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-zinc-500/10 blur-[40px] pointer-events-none" />
                <div className="flex items-center gap-2 text-zinc-400">
                  <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center"><Timer size={16} className="text-zinc-300" /></div>
                  <span className="text-[10px] font-mono uppercase tracking-widest">Sisa Napas</span>
                </div>
                <div className="flex flex-col">
                  <h2 className="text-3xl font-serif text-white">
                    {runwayDays > 1000 ? "Aman" : runwayDays < 0 ? "Kritis" : `${runwayDays} Hari`}
                  </h2>
                  <p className="text-[9px] font-mono text-zinc-500 mt-1 uppercase tracking-widest">Estimasi Brankas Ludes</p>
                </div>
              </div>
            </div>
          </div>

          {/* --- MIDDLE SECTION: TRAFFIC CHART FIXED --- */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col min-h-[350px] lg:col-span-2">
              <div className="flex items-center justify-between mb-8">
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-serif text-white">Traffic Log Finansial</h3>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Aliran keluar masuk dana</span>
                </div>
                <Activity size={18} className="text-zinc-600" />
              </div>
              
              <div className="flex-1 w-full h-[250px]">
                {isLoading ? (
                  <div className="w-full h-full flex items-center justify-center"><Loader2 className="animate-spin text-zinc-500" size={24} /></div>
                ) : analytics.chartData.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">No Traffic Log Detected</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    {/* FIXED: left margin diganti jadi 20 biar Rp...k gak kepotong */}
                    <AreaChart data={analytics.chartData} margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                        <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/><stop offset="95%" stopColor="#ef4444" stopOpacity={0}/></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="date" stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `Rp${val/1000}k`} />
                      <Tooltip contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '12px', fontSize: '12px' }} itemStyle={{ fontFamily: 'monospace' }} formatter={(value: number) => formatRupiah(value)} />
                      <Area type="monotone" dataKey="Pemasukan" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorIn)" />
                      <Area type="monotone" dataKey="Pengeluaran" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorOut)" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-black border border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.05)] relative overflow-hidden group flex flex-col justify-center">
              <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 blur-[50px] pointer-events-none transition-all group-hover:bg-red-500/20" />
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6 relative z-10">
                <ShieldAlert size={28} className="text-red-500 animate-pulse" />
              </div>
              <div className="flex flex-col relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                  <h3 className="text-[10px] font-mono text-red-400 uppercase tracking-widest">Threat Monitor</h3>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed font-light italic">
                  "{isLoading ? "Scanning system..." : getAnomaly()}"
                </p>
              </div>
            </div>
          </div>

          {/* --- REDESIGN SECTION: BREAKDOWN PANEL MODULAR --- */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* BOX JEJAK PENGELUARAN */}
            <div className="p-6 md:p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl font-serif text-white">Jejak Pengeluaran</h3>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Alokasi Penyaluran Uang</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center"><TrendingDown size={18} className="text-red-400" /></div>
              </div>

              {isLoading ? (
                <div className="w-full py-12 flex justify-center"><Loader2 className="animate-spin text-zinc-500" size={24} /></div>
              ) : analytics.expenseCategories.length === 0 ? (
                <div className="py-12 text-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">Kosong / Gak ada pengeluaran</div>
              ) : (
                <div className="flex flex-col gap-3">
                  {analytics.expenseCategories.map((cat, index) => (
                    <div key={index} className="p-4 rounded-2xl bg-[#050505] border border-white/5 flex flex-col gap-3 hover:border-white/10 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-2 h-2 rounded-full", index === 0 ? "bg-red-500" : index === 1 ? "bg-orange-500" : "bg-zinc-600")} />
                          <span className="text-sm font-medium text-zinc-200">{cat.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-zinc-400">{formatRupiah(cat.amount)}</span>
                          <span className="text-[10px] font-mono font-bold text-zinc-400 bg-zinc-900 border border-white/5 py-0.5 px-1.5 rounded-md">{cat.percent}%</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                        <div className={cn("h-full rounded-full transition-all duration-1000", index === 0 ? "bg-gradient-to-r from-red-500 to-rose-600" : index === 1 ? "bg-gradient-to-r from-orange-500 to-amber-500" : "bg-zinc-700")} style={{ width: `${cat.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* BOX SUMBER PEMASUKAN */}
            <div className="p-6 md:p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl font-serif text-white">Sumber Pemasukan</h3>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Sektor Pemicu Inflow</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center"><TrendingUp size={18} className="text-emerald-400" /></div>
              </div>

              {isLoading ? (
                <div className="w-full py-12 flex justify-center"><Loader2 className="animate-spin text-zinc-500" size={24} /></div>
              ) : analytics.incomeCategories.length === 0 ? (
                <div className="py-12 text-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">Kosong / Gak ada inflow</div>
              ) : (
                <div className="flex flex-col gap-3">
                  {analytics.incomeCategories.map((cat, index) => (
                    <div key={index} className="p-4 rounded-2xl bg-[#050505] border border-white/5 flex flex-col gap-3 hover:border-white/10 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-2 h-2 rounded-full", index === 0 ? "bg-emerald-500" : index === 1 ? "bg-teal-500" : "bg-zinc-600")} />
                          <span className="text-sm font-medium text-zinc-200">{cat.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-zinc-400">{formatRupiah(cat.amount)}</span>
                          <span className="text-[10px] font-mono font-bold text-zinc-400 bg-zinc-900 border border-white/5 py-0.5 px-1.5 rounded-md">{cat.percent}%</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                        <div className={cn("h-full rounded-full transition-all duration-1000", index === 0 ? "bg-gradient-to-r from-emerald-500 to-teal-500" : index === 1 ? "bg-gradient-to-r from-teal-500 to-cyan-500" : "bg-zinc-700")} style={{ width: `${cat.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}