'use client';

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { 
  Flame, 
  Skull, 
  Ghost, 
  ShieldAlert, 
  Terminal, 
  Sparkles,
  DollarSign,
  TrendingDown
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function SavageAiPage() {
  const { data: session } = useSession();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // STATE UNTUK METRIK ROASTING
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [borosScore, setBorosScore] = useState(0); // Skor 0-100
  const [sinfulCategory, setSinfulCategory] = useState("-");

  const fetchTransactions = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/transactions");
      if (res.ok) {
        const data = await res.json();
        setTransactions(data);
        calculateSavageMetrics(data);
      }
    } catch (error) {
      console.error("Gagal memuat data untuk Savage AI:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateSavageMetrics = (data: any[]) => {
    let income = 0;
    let expense = 0;
    const categoryMap: Record<string, number> = {};

    data.forEach((tx) => {
      if (tx.type === "income") {
        income += tx.amount;
      } else if (tx.type === "expense") {
        expense += tx.amount;
        categoryMap[tx.category] = (categoryMap[tx.category] || 0) + tx.amount;
      }
    });

    setTotalIncome(income);
    setTotalExpense(expense);

    // 1. Cari Kategori Paling Banyak Keluar Duit (Paling Berdosa)
    let maxCategory = "-";
    let maxAmount = 0;
    Object.keys(categoryMap).forEach((cat) => {
      if (categoryMap[cat] > maxAmount) {
        maxAmount = categoryMap[cat];
        maxCategory = cat;
      }
    });
    setSinfulCategory(maxCategory);

    // 2. Hitung Skor Keborosan (Rasio Pengeluaran dibanding Pemasukan)
    if (income === 0 && expense > 0) {
      setBorosScore(100); // Gak ada pemasukan tapi jajan mulu = Fix Beban Keluarga
    } else if (income === 0 && expense === 0) {
      setBorosScore(0);
    } else {
      const ratio = Math.round((expense / income) * 100);
      setBorosScore(ratio > 100 ? 100 : ratio);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  // MESIN GENERATOR ROASTING MULTI-LEVEL
  const getSavageRoast = () => {
    if (transactions.length === 0) {
      return "DATA KOSONG! Dompet lu masih suci bersih bebas dosa karena belum ada catatan transaksi. Buruan catat sesuatu sana, gw udah gatel pengen ngebongkar kefasihan lu dalam membuang uang!";
    }

    if (totalExpense === 0 && totalIncome > 0) {
      return "Wah, anomali nih. Pemasukan ada tapi pengeluaran nol. Lu beneran hemat atau emang lupa nyatet karena takut kenyataan? Jujur aja lah bos, gak usah manipulasi data pencatatan.";
    }

    if (borosScore >= 90) {
      return `EMG BOLEH SE-BEBAN INI? Pengeluaran lu udah nembus ${borosScore}% dari total pemasukan! Duit lu abis digrogoti sama "${sinfulCategory}". Stop beli barang skena atau top-up gak jelas, sisa saldo lu itu udah gak cukup buat beli seblak porsi komplit!`;
    }

    if (totalExpense > totalIncome) {
      return `Defisit Kuadrat! Besar pasak daripada tiang hoki lu gede. Pengeluaran lu surplus dibanding pendapatan. Gaya hidup lu elit, tapi sisa isi dompet lu beneran lagi menjerit kritis di ICU database Supabase!`;
    }

    if (borosScore >= 50) {
      return `Kategori Lampu Kuning! Setengah pendapatan lu menguap begitu aja. Sektor "${sinfulCategory}" jadi kontributor utama rusaknya stabilitas finansial lu minggu ini. Rem dikit bos sebelum akhir bulan lu terpaksa mode survival makan mie instan dibagi dua.`;
    }

    return "Tumben lagi waras. Pengeluaran lu masih di bawah 50% dari pemasukan. Pertahankan kestabilan ini, jangan mendadak khilaf pas ngeliat diskon flash sale atau diajak nongkrong skena dadakan ya!";
  };

  // Label Tingkat Keborosan
  const getStatusLabel = (score: number) => {
    if (score === 0 && transactions.length === 0) return { text: "SUCI", color: "text-zinc-500 border-zinc-800 bg-zinc-900/20" };
    if (score >= 90) return { text: "CRITICAL BEBAN", color: "text-red-500 border-red-500/20 bg-red-500/5 animate-pulse" };
    if (score >= 60) return { text: "BOROS SKENA", color: "text-orange-400 border-orange-400/20 bg-orange-400/5" };
    return { text: "AMAN TERKENDALI", color: "text-emerald-400 border-emerald-400/20 bg-emerald-400/5" };
  };

  const status = getStatusLabel(borosScore);
  const firstName = session?.user?.name ? session.user.name.split(" ")[0] : "Bosku";

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white overflow-hidden font-sans relative">
      <Sidebar />

      <main className="flex-1 flex flex-col h-screen overflow-y-auto relative">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-red-500/[0.01] blur-[150px] pointer-events-none -z-10" />

        {/* --- HEADER BAR --- */}
        <header className="h-28 flex items-center justify-between px-6 lg:px-10 border-b border-white/5 sticky top-0 bg-[#050505]/80 backdrop-blur-xl z-20">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-3xl font-serif text-zinc-100 tracking-tight">
              Savage <span className="text-red-500 italic">AI.</span>
            </h1>
            <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <Terminal size={12} className="text-red-500" />
              Asisten AI Paling Julid Sedunia
            </p>
          </div>
        </header>

        {/* --- KONTEN ANALISIS INTELIJEN --- */}
        <div className="p-6 lg:p-10 flex flex-col gap-8">
          
          {/* BARIS METRIK SECURITY DOMPET */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* STATUS KEBOROSAN */}
            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-between shadow-xl relative overflow-hidden">
              <div className="flex justify-between items-start mb-6">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Status Keborosan</span>
                <Skull size={16} className="text-zinc-600" />
              </div>
              <div>
                <span className={cn("text-xs font-mono border px-3 py-1 rounded-full uppercase tracking-wider font-bold", status.color)}>
                  {status.text}
                </span>
                <h2 className="text-4xl font-serif text-white mt-4 font-mono">{borosScore}%</h2>
              </div>
            </div>

            {/* KATEGORI PALING BERDOSA */}
            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-between shadow-xl">
              <div className="flex justify-between items-start mb-6">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Kategori Paling Berdosa</span>
                <Ghost size={16} className="text-zinc-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium text-zinc-300 truncate max-w-full">
                  {sinfulCategory !== "-" ? sinfulCategory.split(" (")[0] : "-"}
                </h3>
                <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest mt-2">
                  {sinfulCategory !== "-" ? "Sektor Pembuangan Utama" : "Belum terdeteksi"}
                </p>
              </div>
            </div>

            {/* RISK STATUS */}
            <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-white/5 flex flex-col justify-between shadow-xl">
              <div className="flex justify-between items-start mb-6">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Ancaman Finansial</span>
                <ShieldAlert size={16} className="text-zinc-600" />
              </div>
              <div>
                <h3 className="text-xl font-serif text-white">
                  {borosScore >= 80 ? "🚨 HIGH RISK" : borosScore >= 50 ? "⚠️ MEDIUM" : "🛡️ LOW RISK"}
                </h3>
                <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest mt-2">
                  Tingkat Bahaya Akhir Bulan
                </p>
              </div>
            </div>

          </div>

          {/* --- PANEL UTAMA TERMINAL AI ROASTING --- */}
          <div className="w-full border border-red-500/10 bg-black rounded-3xl p-6 md:p-8 shadow-[0_0_40px_rgba(239,68,68,0.02)] relative overflow-hidden flex flex-col gap-6">
            <div className="absolute top-0 right-0 w-48 h-48 bg-red-500/[0.02] blur-[80px] pointer-events-none" />
            
            {/* Header Terminal */}
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
                <span className="text-xs font-mono tracking-wider text-zinc-400 uppercase">
                  Tameh_Intelligence_Core.sh
                </span>
              </div>
              <Sparkles size={14} className="text-red-500" />
            </div>

            {/* Isi Output Roasting */}
            <div className="py-6 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="text-red-500 font-mono text-sm shrink-0 select-none">savage_ai@tameh:~$</span>
                <p className="text-sm md:text-base text-zinc-200 font-mono leading-relaxed tracking-wide">
                  {isLoading ? "Menghubungkan ke server otak AI..." : `Halo ${firstName}. Analisis kelakuan lu berhasil digenerate:`}
                </p>
              </div>

              {!isLoading && (
                <div className="flex items-start gap-3 pl-0 md:pl-6 mt-2 bg-red-500/[0.02] border border-red-500/10 p-5 rounded-2xl">
                  <Flame size={20} className="text-red-500 shrink-0 mt-0.5 animate-pulse" />
                  <p className="text-sm md:text-base text-red-200 font-mono font-light leading-relaxed">
                    {getSavageRoast()}
                  </p>
                </div>
              )}
            </div>

            {/* Footer Terminal */}
            <div className="flex items-center justify-between border-t border-white/5 pt-4 text-[10px] font-mono text-zinc-600 uppercase tracking-widest">
              <span>System: Online</span>
              <span>Target: {firstName}</span>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}