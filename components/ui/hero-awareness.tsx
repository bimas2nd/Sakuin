'use client';

import React from "react";
import { ArrowRight, Wallet, Flame, TrendingDown } from "lucide-react";
import { TransitionLink } from "@/components/ui/transition-link"; // <-- IMPORT ANIMASI

export function HeroAwareness() {
  return (
    <section id="hero" className="relative w-full flex flex-col items-center justify-start text-center pt-28 md:pt-32 pb-20 md:pb-28 bg-[#050505] overflow-hidden">
      
      <div className="absolute top-24 md:top-36 left-1/2 -translate-x-1/2 w-[300px] md:w-[600px] h-[200px] md:h-[300px] bg-white/[0.05] blur-[90px] md:blur-[120px] pointer-events-none -z-10 rounded-full" />

      <div className="inline-flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full border border-white/10 bg-zinc-900/50 backdrop-blur-md mb-5 md:mb-6 animate-fade-in-up">
        <span className="text-[9px] md:text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
          <Flame size={10} className="text-red-500 md:w-3 md:h-3" /> Dompet Sekarat, Gaya Konglomerat
        </span>
      </div>

      <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[8rem] font-serif tracking-tighter text-white leading-[1.05] md:leading-[0.95] mb-5 md:mb-6 drop-shadow-2xl animate-fade-in-up px-4" style={{ animationDelay: '0.1s' }}>
        Validasi Terus, <br className="hidden md:block"/> 
        <span className="text-zinc-500 italic font-light tracking-tight">Saldo Minus.</span>
      </h1>

      <p className="text-zinc-400 text-[11px] md:text-base max-w-xl lg:max-w-2xl mx-auto mb-8 md:mb-10 font-light leading-relaxed md:leading-relaxed animate-fade-in-up px-8 md:px-6" style={{ animationDelay: '0.2s' }}>
        Stop denial pake dalih "self-reward" atau "healing". Sakuin bakal nge-track pengeluaran fomo lo, terus ngasih <span className="text-white font-medium border-b border-red-500/50 pb-0.5">Roastingan Maut</span> biar lo sadar diri sebelum akhir bulan cuma bisa ngandelin promag.
      </p>

      {/* TOMBOL CTA HERO */}
      <div className="animate-fade-in-up mb-12 md:mb-16 relative z-30" style={{ animationDelay: '0.3s' }}>
        <TransitionLink href="/login" className="group relative inline-flex items-center gap-3 px-6 md:px-8 py-3 md:py-4 rounded-full bg-white text-black text-[10px] md:text-xs font-bold uppercase tracking-widest transition-all hover:bg-zinc-200 hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.15)]">
          Let's Sakuin
          <ArrowRight size={14} className="md:w-4 md:h-4 transition-transform group-hover:translate-x-1" />
        </TransitionLink>
      </div>

      <div className="relative w-full max-w-4xl h-[180px] md:h-[300px] flex justify-center perspective-[1000px] animate-fade-in-up mb-8 md:mb-10" style={{ animationDelay: '0.4s' }}>
        
        <div className="absolute z-20 top-0 w-[85%] sm:w-[320px] md:w-[420px] rounded-2xl border border-zinc-800 bg-zinc-950/90 backdrop-blur-xl p-5 md:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.8)] animate-float">
          <div className="flex justify-between items-center mb-4 md:mb-5 border-b border-zinc-800 pb-3 md:pb-4">
            <span className="text-[9px] md:text-xs uppercase tracking-[0.2em] font-mono text-zinc-500">Savage Insight</span>
            <div className="flex h-1.5 w-1.5 md:h-2 md:w-2 rounded-full bg-red-500 animate-pulse" />
          </div>
          <p className="text-sm md:text-lg text-zinc-300 leading-relaxed text-left font-light">
            "Lo abis <span className="font-semibold text-white">Rp 450.000</span> buat ngopi skena. Giliran bayar utang temen mendadak amnesia. Waras lo?"
          </p>
        </div>

        <div className="hidden md:block absolute z-10 md:left-12 top-20 md:w-[280px] rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 rotate-[-6deg] opacity-95 animate-float-delayed shadow-2xl">
           <div className="flex items-center gap-3 mb-4">
             <div className="p-2 bg-red-500/10 rounded-lg text-red-500"><TrendingDown size={14}/></div>
             <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-[0.1em]">Dosa Fomo</span>
           </div>
           <p className="text-3xl font-serif text-white text-left">Rp 850<span className="text-zinc-600">.000</span></p>
        </div>

        <div className="hidden md:block absolute z-10 md:right-12 top-14 md:w-[280px] rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 rotate-[6deg] opacity-95 animate-float-reverse shadow-2xl">
           <div className="flex items-center gap-3 mb-4">
             <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-500"><Wallet size={14}/></div>
             <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-[0.1em]">Sisa Nafas</span>
           </div>
           <p className="text-3xl font-serif text-white text-left">Rp 125<span className="text-zinc-600">.000</span></p>
           <div className="mt-3 flex">
             <span className="text-[10px] text-zinc-400 font-mono border border-zinc-800 bg-zinc-900 px-2 py-1 rounded">Status: OTW Pinjol</span>
           </div>
        </div>

      </div>

      <div className="absolute bottom-0 left-0 w-full overflow-hidden flex py-4 z-40 bg-gradient-to-t from-[#050505] via-[#050505]/80 to-transparent">
        <div className="flex whitespace-nowrap animate-marquee-seamless w-max">
          {[0, 1].map((set) => (
            <div key={set} className="flex items-center gap-8 md:gap-16 pr-8 md:pr-16" aria-hidden={set === 1}>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Real-time Financial Roasting</span>
              <span className="text-red-500/30 text-xs">✦</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">No More Fomo</span>
              <span className="text-red-500/30 text-xs">✦</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Sakuin Reality Check</span>
              <span className="text-red-500/30 text-xs">✦</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Stop Denial</span>
              <span className="text-red-500/30 text-xs">✦</span>
            </div>
          ))}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes marqueeSeamless {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); } 
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          opacity: 0;
        }
        .animate-float { animation: float 6s ease-in-out infinite; }
        .animate-float-delayed { animation: float 7s ease-in-out infinite; animation-delay: 2s; }
        .animate-float-reverse { animation: float 8s ease-in-out infinite reverse; }
        .animate-marquee-seamless { animation: marqueeSeamless 25s linear infinite; }
      `}} />
    </section>
  );
}