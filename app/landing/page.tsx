'use client';

import { Header } from '@/components/ui/header';
import HeroSection from '@/components/ui/hero-section';
import FeaturesSection from '@/components/ui/features-section';
import AboutSakuin from '@/components/ui/about-sakuin';

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#050505] text-white">
      <Header />

      <HeroSection />

      <FeaturesSection />

      <AboutSakuin />
    </main>
  );
}
