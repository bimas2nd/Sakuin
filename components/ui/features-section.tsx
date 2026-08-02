'use client';

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const FEATURES = [
  { id: "01", title: "Auto-Track", desc: "Connects to your bank and e-wallets. Every transaction lands in its category. No manual input. No excuses.", tag: "Core", bar: "bg-zinc-500", numColor: "text-zinc-800" },
  { id: "02", title: "FOMO Detection", desc: "The algorithm spots emotional spending patterns before they calcify. Late-night top-ups. Weekday coffee binges. It sees everything.", tag: "AI", bar: "bg-sky-500", numColor: "text-sky-950" },
  { id: "03", title: "Reality Alerts", desc: "Gentle push when your spending drifts. Not spam. Not guilt. Just enough to keep your feet on the ground.", tag: "Smart", bar: "bg-emerald-500", numColor: "text-emerald-950" },
  { id: "04", title: "Impulse Score", desc: "A single number that tracks your spending impulse. Watch it drop as your financial discipline grows.", tag: "Metric", bar: "bg-amber-500", numColor: "text-amber-950" },
  { id: "05", title: "Goal Anchor", desc: "Set something real — a trip, a gadget, a savings target. Every expense shows how it pulls you closer or farther.", tag: "Motivation", bar: "bg-violet-500", numColor: "text-violet-950" },
  { id: "06", title: "Circle Reality", desc: "See how your habits stack against your circle. Anonymous. No judgment. Just the mirror you didn't ask for.", tag: "Social", bar: "bg-rose-500", numColor: "text-rose-950" },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="relative w-full py-28 md:py-36 overflow-hidden bg-[#050505] border-t border-white/5">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-white/[0.015] blur-[200px] pointer-events-none rounded-full" />
      <div className="absolute top-16 right-20 w-2 h-2 rounded-full bg-white/[0.04] hidden md:block" />
      <div className="absolute bottom-32 left-16 w-1 h-1 rounded-full bg-white/[0.06] hidden md:block" />
      <div className="absolute top-[40%] left-[5%] w-px h-24 bg-gradient-to-b from-white/[0.02] to-transparent hidden md:block" />
      <div className="absolute top-[20%] right-[8%] w-px h-32 bg-gradient-to-b from-white/[0.03] to-transparent hidden md:block" />
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
          backgroundRepeat: "repeat", backgroundSize: "128px 128px",
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-6">
        <motion.div initial={{ opacity: 0, y: 50 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.6 }} className="flex flex-col items-center text-center mb-16 md:mb-20">
          <div className="flex items-center gap-3 mb-8">
            <span className="w-6 h-px bg-zinc-600" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">Sakuin Platform</span>
            <span className="w-6 h-px bg-zinc-600" />
          </div>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-serif text-white tracking-tight mb-5 leading-[1.05]">
            What Makes Sakuin<br /><span className="text-zinc-500 italic font-light">Actually Different.</span>
          </h2>
          <p className="text-zinc-500 text-sm md:text-base font-light max-w-lg mx-auto">Not a budgeting app. Not a lecture. A mirror for your money habits.</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: i * 0.08, type: "spring", stiffness: 180, damping: 22 }}
              className="group relative rounded-2xl p-7 md:p-8 overflow-hidden bg-zinc-900/80 border border-white/[0.06] transition-all duration-300"
            >
              <span className={cn("absolute -top-4 -right-2 text-[7rem] md:text-[9rem] font-serif font-bold leading-none select-none pointer-events-none", f.numColor)}>{f.id}</span>
              <div className={cn("absolute left-0 top-6 bottom-6 w-[3px] rounded-r-full", f.bar)} />
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-3">
                  <span className={cn("text-[9px] font-mono uppercase tracking-[0.2em]", f.bar === "bg-zinc-500" ? "text-zinc-500" : f.bar.replace("bg-", "text-").replace("500", "400"))}>{f.tag}</span>
                </div>
                <h3 className="text-xl md:text-2xl font-serif text-white mb-3 leading-snug">{f.title}</h3>
                <p className="text-[13px] md:text-sm text-zinc-400 font-light leading-relaxed max-w-sm">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.3 }} className="text-center text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-700 mt-16">
          Sakuin<span className="text-emerald-500/30">.</span>check
        </motion.p>
      </div>
    </section>
  );
}
