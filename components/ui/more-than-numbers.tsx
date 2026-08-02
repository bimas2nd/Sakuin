'use client';

import { motion } from 'framer-motion';

export default function MoreThanNumbers() {
  return (
    <section className="relative w-full py-28 md:py-36 overflow-hidden bg-[#050505] border-t border-white/5">
      {/* Decorative */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-white/[0.012] blur-[180px] pointer-events-none rounded-full" />
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat', backgroundSize: '128px 128px',
        }}
      />

      <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.8 }}
        >
          <p className="text-xs font-mono uppercase tracking-[0.25em] text-zinc-600 mb-8">
            Philosophy
          </p>

          <h2 className="text-5xl md:text-6xl lg:text-7xl font-serif text-white tracking-tight leading-[1.1] mb-8">
            Sakuin isn&rsquo;t just
            <br />
            <span className="relative">
              <span className="text-zinc-500 italic font-light">numbers.</span>
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-16 h-[2px] bg-white/[0.08] rounded-full" />
            </span>
          </h2>

          <p className="text-zinc-500 text-sm md:text-base font-light leading-relaxed max-w-lg mx-auto mb-10">
            It&rsquo;s about catching the moment between &ldquo;I deserve this&rdquo; and
            &ldquo;where did my money go.&rdquo; Awareness before analytics.
            Understanding before action.
          </p>
        </motion.div>

        {/* Three key pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 mt-6">
          {[
            { label: 'Awareness', desc: 'See the pattern before it becomes a habit.' },
            { label: 'Honesty', desc: 'No sugarcoating. Just the real picture.' },
            { label: 'Freedom', desc: 'Control your money. Don\'t let it control you.' },
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12, duration: 0.5 }}
              className="flex flex-col items-center text-center gap-2"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-600">
                {('0' + (i + 1)).slice(-2)}
              </span>
              <h4 className="text-lg font-serif text-white">{item.label}</h4>
              <p className="text-xs text-zinc-500 font-light leading-relaxed max-w-[180px]">
                {item.desc}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Divider */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="w-px h-12 bg-white/[0.04] mx-auto mt-14"
        />

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-700 mt-6"
        >
          Sakuin<span className="text-emerald-500/30">.</span>check
        </motion.p>
      </div>
    </section>
  );
}
