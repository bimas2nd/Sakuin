'use client';

import { motion } from "framer-motion";

const FEATURES = [
  { id: "01", title: "Auto-Track", desc: "Connects to your bank and e-wallets. Every transaction lands in its category. No manual input. No excuses." },
  { id: "02", title: "FOMO Detection", desc: "The algorithm spots emotional spending patterns before they calcify. Late-night top-ups. Weekday coffee binges. It sees everything." },
  { id: "03", title: "Reality Alerts", desc: "Gentle push when your spending drifts. Not spam. Not guilt. Just enough to keep your feet on the ground." },
  { id: "04", title: "Impulse Score", desc: "A single number that tracks your spending impulse. Watch it drop as your financial discipline grows." },
  { id: "05", title: "Goal Anchor", desc: "Set something real — a trip, a gadget, a savings target. Every expense shows how it pulls you closer or farther." },
  { id: "06", title: "Circle Reality", desc: "See how your habits stack against your circle. Anonymous. No judgment. Just the mirror you didn't ask for." },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="relative w-full py-28 md:py-36 overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] max-w-3xl h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="absolute top-16 right-20 w-1.5 h-1.5 rounded-full bg-white/[0.05] hidden md:block" />
      <div className="absolute bottom-32 left-16 w-1 h-1 rounded-full bg-white/[0.07] hidden md:block" />

      <div className="relative z-10 max-w-5xl mx-auto px-6">
        <motion.div initial={{ opacity: 0, y: 50 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.6 }} className="flex flex-col items-center text-center mb-16 md:mb-20">
          <div className="flex items-center gap-3 mb-8">
            <span className="w-6 h-px bg-zinc-700" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">Sakuin Platform</span>
            <span className="w-6 h-px bg-zinc-700" />
          </div>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-serif text-white tracking-tight mb-5 leading-[1.05]">
            What Makes Sakuin<br /><span className="text-zinc-500 italic font-light">Actually Different.</span>
          </h2>
          <p className="text-zinc-500 text-sm md:text-base font-light max-w-lg mx-auto">Not a budgeting app. Not a lecture. A mirror for your money habits.</p>
        </motion.div>

        <div className="mt-6">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ delay: i * 0.05, duration: 0.5, ease: "easeOut" }}
              className="group relative grid grid-cols-1 md:grid-cols-[80px_1fr_1.1fr] gap-2 md:gap-8 items-start md:items-center py-8 md:py-10 px-4 md:px-6 -mx-4 md:-mx-6 border-t border-white/[0.08] transition-colors duration-300 hover:bg-white/[0.02]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-px bg-white/0 group-hover:bg-white/40 transition-colors duration-300" />
              <span className="text-[10px] font-mono tracking-[0.2em] text-zinc-600 group-hover:text-zinc-300 transition-colors duration-300">/{f.id}</span>
              <h3 className="text-2xl md:text-4xl font-serif text-zinc-300 group-hover:text-white group-hover:translate-x-1 md:group-hover:translate-x-2 transition-all duration-300 leading-tight">
                {f.title}
              </h3>
              <p className="text-sm md:text-[15px] text-zinc-500 group-hover:text-zinc-400 font-light leading-relaxed max-w-md md:justify-self-end md:text-right transition-colors duration-300">
                {f.desc}
              </p>
            </motion.div>
          ))}
          <div className="border-t border-white/[0.08]" />
        </div>

        <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.3 }} className="text-center text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-600 mt-20">
          Sakuin<span className="text-white">.</span>check
        </motion.p>
      </div>
    </section>
  );
}
