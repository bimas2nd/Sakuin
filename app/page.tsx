'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import EtherealSplash from '@/components/ui/ethereal-shadow';

export default function SplashScreen() {
  const [isLeaving, setIsLeaving] = useState(false);
  const router = useRouter();

  const handleEnter = () => {
    setIsLeaving(true);
    setTimeout(() => {
      router.push('/landing');
    }, 800);
  };

  return (
    <div
      className={cn(
        'relative w-full h-screen overflow-hidden bg-[#050505] text-white transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]',
        isLeaving ? 'opacity-0 scale-110 blur-md' : 'opacity-100 scale-100 blur-0'
      )}
    >
      <EtherealSplash
        color="rgba(255, 255, 255, 0.12)"
        animation={{ scale: 100, speed: 70 }}
        noise={{ opacity: 1, scale: 1.5 }}
        sizing="fill"
        className="absolute inset-0"
      >
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <p className="mb-4 text-[10px] md:text-xs uppercase tracking-[0.6em] text-zinc-500 font-light">
            Track Less. Think More.
          </p>

          <h1 className="text-5xl md:text-7xl font-serif tracking-widest text-zinc-200 font-light">
            SAKUIN.
          </h1>

          <button
            onClick={handleEnter}
            className="group mt-20 flex items-center gap-3 text-zinc-400 hover:text-white text-[11px] tracking-[0.4em] uppercase font-light transition-colors duration-500 relative py-2"
          >
            <span>Enter Sakuin.</span>
            <ArrowRight
              size={14}
              className="text-zinc-500 group-hover:text-white transition-all duration-500 group-hover:translate-x-2"
            />
            <span className="absolute bottom-0 left-0 w-0 h-[1px] bg-zinc-400 transition-all duration-500 group-hover:w-full group-hover:bg-white" />
          </button>
        </div>
      </EtherealSplash>
    </div>
  );
}