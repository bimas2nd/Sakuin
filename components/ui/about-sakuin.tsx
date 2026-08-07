'use client';

export default function AboutSakuin() {
  return (
    <section id="about" className="relative w-full py-20 md:py-32 text-zinc-100 overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] max-w-3xl h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="absolute bottom-20 right-16 w-1.5 h-1.5 rounded-full bg-white/[0.05] hidden md:block" />
      <div className="absolute top-40 left-20 w-1 h-1 rounded-full bg-white/[0.07] hidden md:block" />

      <div className="max-w-[1400px] mx-auto px-6 md:px-12 relative z-10">

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">

          <div className="lg:col-span-5 lg:sticky lg:top-32 mb-4 lg:mb-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500 mb-4 md:mb-6 block">
              {'// Philosophy'}
            </span>
            <h2 className="text-4xl sm:text-5xl md:text-7xl font-serif leading-[1.1] lg:leading-[0.95] tracking-tight text-white">
              Sakuin <br />
              <span className="text-zinc-600 italic font-light">isn&rsquo;t just</span> <br />
              numbers.
            </h2>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-10 md:gap-12">
            <p className="text-lg md:text-2xl font-light text-zinc-400 leading-relaxed max-w-xl text-left">
              It&rsquo;s about catching the moment between &ldquo;I deserve this&rdquo; and
              &ldquo;where did my money go.&rdquo; Awareness before analytics.
              Understanding before action.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 pt-10 md:pt-12 border-t border-zinc-900">
              <div>
                <span className="text-[10px] font-mono text-zinc-600 block mb-3">{'// 01. Awareness'}</span>
                <h4 className="text-lg font-medium mb-2 text-white">See the Pattern</h4>
                <p className="text-sm text-zinc-500 leading-relaxed text-left font-light">
                  Know your habits before they know you. Spot the loop before it becomes a lifestyle.
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono text-zinc-600 block mb-3">{'// 02. Honesty'}</span>
                <h4 className="text-lg font-medium mb-2 text-white">No Sugarcoating</h4>
                <p className="text-sm text-zinc-500 leading-relaxed text-left font-light">
                  Just the real picture. No fluff. No judgment. Just clarity on where you actually stand.
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono text-zinc-600 block mb-3">{'// 03. Freedom'}</span>
                <h4 className="text-lg font-medium mb-2 text-white">Take Control</h4>
                <p className="text-sm text-zinc-500 leading-relaxed text-left font-light">
                  Control your money before it controls you. Financial freedom starts with a single honest glance.
                </p>
              </div>
            </div>
          </div>

        </div>

        <div className="mt-20 md:mt-32 pt-16 md:pt-20 border-t border-zinc-900 text-center">
          <p className="text-zinc-500 text-xs md:text-sm italic font-serif tracking-wide">
            &ldquo;Financial control is the highest form of personal freedom.&rdquo;
          </p>
        </div>

        {/* Footer */}
        <footer className="mt-16 md:mt-24 pt-8 pb-2 border-t border-white/[0.06] flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="font-serif text-xl tracking-widest text-zinc-100">SAKUIN<span className="text-white">.</span></p>
          <p className="text-[9px] font-mono uppercase tracking-[0.3em] text-zinc-600">Financial Intelligence</p>
          <p className="text-[9px] font-mono uppercase tracking-[0.3em] text-zinc-600">© 2026 Sakuin</p>
        </footer>
      </div>
    </section>
  );
}
