'use client';

import React from 'react';

export default function AboutSakuin() {
  return (
    // Mengatur padding biar gak terlalu renggang di HP (py-20 di HP, py-32 di laptop)
    <section id="about" className="relative w-full py-20 md:py-32 bg-[#050505] text-zinc-100 overflow-hidden border-t border-white/5">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12">
        
        {/* Layout Editorial: Kiri buat Heading, Kanan buat Text */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          
          {/* ===================== LEFT: HEADING ===================== */}
          {/* KUNCI FIX: sticky diubah jadi lg:sticky biar di HP gak melayang matokin teks lain */}
          <div className="lg:col-span-5 lg:sticky lg:top-32 mb-4 lg:mb-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500 mb-4 md:mb-6 block">
              // Philosophy
            </span>
            {/* KUNCI FIX: text-4xl di HP, leading-[1.1] di HP biar gak tabrakan atas bawah */}
            <h2 className="text-4xl sm:text-5xl md:text-7xl font-serif leading-[1.1] lg:leading-[0.95] tracking-tight text-white">
              Sakuin <br />
              <span className="text-zinc-600 italic font-light">bukan sekadar</span> <br />
              angka.
            </h2>
          </div>

          {/* ===================== RIGHT: CONTENT ===================== */}
          <div className="lg:col-span-7 flex flex-col gap-10 md:gap-12">
            {/* Ukuran teks paragraf utama disesuaikan buat mobile layout */}
            <p className="text-lg md:text-2xl font-light text-zinc-400 leading-relaxed max-w-xl text-left">
              Kita percaya uang itu energi. Kalau lu biarin dia bocor tanpa arah, lu bakal kehilangan kendali atas waktu dan pilihan lu sendiri.
            </p>

            {/* Grid Fitur Minimalis */}
            {/* Jarak gap disesuaikan biar di HP gak terlalu jauh renggangnya */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12 pt-10 md:pt-12 border-t border-zinc-900">
              <div>
                <span className="text-[10px] font-mono text-zinc-600 block mb-3">// 01. Clarity</span>
                <h4 className="text-lg font-medium mb-2 text-white">Visibilitas Total</h4>
                <p className="text-sm text-zinc-500 leading-relaxed text-left font-light">
                  Gak ada lagi istilah 'uang habis buat apa'. Semua terekam, terstruktur, dan transparan.
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono text-zinc-600 block mb-3">// 02. Intentionality</span>
                <h4 className="text-lg font-medium mb-2 text-white">Belanja Sadar</h4>
                <p className="text-sm text-zinc-500 leading-relaxed text-left font-light">
                  Membantu lu membedakan mana 'kebutuhan' dan mana 'FOMO' yang didorong algoritmik.
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* Closing Quote - Element Pemanis */}
        {/* mt-20 di HP biar gak kepanjangan jidat kosongnya */}
        <div className="mt-20 md:mt-32 pt-16 md:pt-20 border-t border-zinc-900 text-center">
          <p className="text-zinc-600 text-xs md:text-sm italic font-serif tracking-wide">
            "Kendali finansial adalah bentuk tertinggi dari kebebasan pribadi."
          </p>
        </div>
      </div>
    </section>
  );
}