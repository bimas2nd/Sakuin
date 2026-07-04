'use client';

import { Header } from '@/components/ui/header';
import { HeroAwareness } from '@/components/ui/hero-awareness';
import NewsAwareness from '@/components/ui/news-awareness';
import AboutSakuin from '@/components/ui/about-sakuin';

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#050505] text-white">
      <Header />

      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-white/[0.02] blur-[200px] pointer-events-none z-0" />

      <div className="relative z-10 w-full pt-28 md:pt-32">
        <HeroAwareness />
      </div>

      <div className="relative z-10 w-full mt-10 border-y border-white/5 bg-[#030303]">
        <NewsAwareness />
      </div>

      <AboutSakuin />
    </main>
  );
}
