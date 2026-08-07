'use client';

import { ArrowRight } from 'lucide-react';
import { TransitionLink } from '@/components/ui/transition-link';

export default function HeroSection() {
  return (
    <section
      id="hero"
      className="relative w-full min-h-screen flex flex-col items-center justify-center overflow-hidden pt-28 pb-0"
    >
      <div className="absolute top-44 right-16 w-1.5 h-1.5 rounded-full bg-white/[0.07] hidden md:block" />
      <div className="absolute bottom-60 left-24 w-1 h-1 rounded-full bg-white/[0.09] hidden md:block" />

      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-5xl mx-auto flex-1 justify-center">
        <div className="flex items-center gap-3 mb-8">
          <span className="w-6 h-px bg-zinc-700" />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">
            Track Less. Think More.
          </span>
          <span className="w-6 h-px bg-zinc-700" />
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-7xl font-serif tracking-tight text-white leading-[1.05] mb-6">
          Your Money.
          <br />
          <span className="text-zinc-500 italic font-light">Your Reality.</span>
        </h1>

        <p className="text-zinc-400 text-sm md:text-base max-w-xl mx-auto mb-12 font-light leading-relaxed">
          Every impulsive buy, every late-night top-up, every &ldquo;treat
          yourself&rdquo; quietly draining your account &mdash; tracked.
          Real insights. No fluff.
        </p>

        <div className="flex flex-col items-center justify-center gap-6">
          <TransitionLink
            href="/login"
            className="group inline-flex items-center gap-3 px-9 py-4 rounded-full bg-white text-black text-[10px] font-bold uppercase tracking-[0.2em] transition-all hover:bg-zinc-200 hover:scale-105 active:scale-95 shadow-[0_0_40px_rgba(255,255,255,0.2)]"
          >
            Get Started
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
          </TransitionLink>

          <TransitionLink
            href="/login?mode=login"
            variant="morph"
            className="group relative inline-flex items-center gap-2 text-zinc-400 hover:text-white text-[11px] tracking-[0.4em] uppercase font-light transition-colors duration-500 py-2"
          >
            Sign In
            <span className="absolute bottom-0 left-0 h-px w-0 bg-zinc-400 transition-all duration-500 group-hover:w-full group-hover:bg-white" />
          </TransitionLink>
        </div>

        {/* Stats strip */}
        <div className="relative w-full mt-12">
          <div className="mx-auto flex max-w-3xl flex-col sm:flex-row items-center justify-center gap-6 sm:gap-14 px-6">
            <div className="text-center">
              <p className="text-2xl md:text-3xl font-serif text-white">Rp 4.2<span className="text-zinc-600">M</span></p>
              <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500 mt-1">Avg. FOMO spent / month</p>
            </div>
            <div className="hidden sm:block w-px h-10 bg-zinc-800" />
            <div className="text-center">
              <p className="text-2xl md:text-3xl font-serif text-white">89<span className="text-zinc-600">%</span></p>
              <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500 mt-1">Gen Z in denial</p>
            </div>
            <div className="hidden sm:block w-px h-10 bg-zinc-800" />
            <div className="text-center">
              <p className="text-2xl md:text-3xl font-serif text-white">Rp 0</p>
              <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500 mt-1">Excuses tolerated</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom marquee */}
      <div className="relative w-full overflow-hidden mt-10 pt-4 pb-6">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[90%] max-w-5xl h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <div className="flex whitespace-nowrap animate-marquee w-max">
          {[0, 1].map((set) => (
            <div
              key={set}
              className="flex items-center gap-10 md:gap-16 pr-10 md:pr-16"
              aria-hidden={set === 1}
            >
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Reality Check</span>
              <span className="text-zinc-800 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">No More Denial</span>
              <span className="text-zinc-800 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Know Your Money</span>
              <span className="text-zinc-800 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Track FOMO</span>
              <span className="text-zinc-800 text-xs">/</span>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-zinc-600 font-mono">Sakuin</span>
              <span className="text-zinc-800 text-xs">/</span>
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
