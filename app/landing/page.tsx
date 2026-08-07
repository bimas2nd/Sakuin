'use client';

import EtherealSplash from '@/components/ui/ethereal-shadow';
import { Header } from '@/components/ui/header';
import HeroSection from '@/components/ui/hero-section';
import FeaturesSection from '@/components/ui/features-section';
import AboutSakuin from '@/components/ui/about-sakuin';

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#050505] text-white">
      {/* Ethereal glow menyambung (render statis biar smooth, tanpa animasi SVG per-frame) */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <EtherealSplash
          color="rgba(255, 255, 255, 0.08)"
          animation={{ scale: 100, speed: 70 }}
          noise={{ opacity: 1, scale: 1.5 }}
          sizing="fill"
          animated={false}
        />
      </div>

      <div className="relative z-10">
        <Header />

        <HeroSection />

        <FeaturesSection />

        <AboutSakuin />
      </div>
    </main>
  );
}
