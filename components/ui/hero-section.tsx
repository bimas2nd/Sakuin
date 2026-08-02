'use client';

import { ArrowRight } from 'lucide-react';
import { TransitionLink } from '@/components/ui/transition-link';

export default function HeroSection() {
  return (
    <section
      id="hero"
      className="relative w-full min-h-screen flex flex-col items-center justify-center overflow-hidden bg-[#050505] pt-28 pb-0"
    >
      {/* Decorative bg */}
      <div className="absolute top-24 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-white/[0.03] blur-[150px] pointer-events-none rounded-full" />

      <div className="absolute top-40 right-10 w-2 h-2 rounded-full bg-white/[0.04] hidden md:block" />
      <div className="absolute bottom-60 left-20 w-1 h-1 rounded-full bg-white/[0.06] hidden md:block" />
      <div className="absolute top-1/3 right-1/4 w-3 h-3 rounded-full bg-white/[0.03] hidden md:block" />

      <div className="absolute top-[60%] left-[10%] w-px h-20 bg-gradient-to-b from-white/[0.03] to-transparent hidden md:block" />
      <div className="absolute top-[30%] right-[15%] w-px h-32 bg-gradient-to-b from-white/[0.02] to-transparent hidden md:block" />

      <div
        className="absolute inset-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '128px 128px',
        }}
      />

      {/* Main hero content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-5xl mx-auto flex-1 justify-center">
        <div className="flex items-center gap-3 mb-8">
          <span className="w-6 h-px bg-zinc-600" />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            Track Less. Think More.
          </span>
          <span className="w-6 h-px bg-zinc-600" />
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-serif tracking-tight text-white leading-[1.05] mb-6">
          Your Money.
          <br />
          <span className="text-zinc-500 italic font-light">Your Reality.</span>
        </h1>

        <p className="text-zinc-400 text-sm md:text-base max-w-xl mx-auto mb-10 font-light leading-relaxed">
          Sakuin tracks every impulsive buy, every late-night top-up, and every
          &ldquo;treat yourself&rdquo; that&rsquo;s quietly draining your account.
          Real insights. No fluff.
        </p>

        <TransitionLink
          href="/login"
          className="group inline-flex items-center gap-3 px-8 py-3.5 rounded-full bg-white text-black text-[10px] font-bold uppercase tracking-widest transition-all hover:bg-zinc-200 hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.15)]"
        >
          Get Started
          <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
        </TransitionLink>

        <div className="flex items-center gap-8 md:gap-12 mt-14 self-start">
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-serif text-white">Rp 4.2<span className="text-zinc-600">M</span></p>
            <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500 mt-1">Avg. FOMO spent / month</p>
          </div>
          <div className="w-px h-10 bg-zinc-800" />
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-serif text-white">89<span className="text-zinc-600">%</span></p>
            <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500 mt-1">Gen Z in denial</p>
          </div>
          <div className="w-px h-10 bg-zinc-800" />
          <div className="text-center">
            <p className="text-2xl md:text-3xl font-serif text-emerald-400">Rp 0</p>
            <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500 mt-1">Excuses tolerated</p>
          </div>
        </div>
      </div>

      {/* Bottom marquee — fills space & adds character */}
      <div className="relative w-full overflow-hidden mt-20 pt-4 pb-6 border-t-2 border-zinc-700">
        <div className="flex whitespace-nowrap animate-marquee w-max">
          {[0, 1].map((set) => (
            <div
              key={set}
              className="flex items-center gap-10 md:gap-16 pr-10 md:pr-16"
              aria-hidden={set === 1}
            >
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Reality Check</span>
              <span className="text-zinc-700 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">No More Denial</span>
              <span className="text-zinc-700 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Know Your Money</span>
              <span className="text-zinc-700 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Track FOMO</span>
              <span className="text-zinc-700 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Sakuin</span>
              <span className="text-zinc-700 text-xs">/</span>
            </div>
          ))}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 28s linear infinite;
        }
      `}} />
    </section>
  );
}
