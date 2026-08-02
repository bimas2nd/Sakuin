'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MenuToggleIcon } from '@/components/ui/menu-toggle-icon';
import { useScroll } from '@/components/ui/use-scroll';
import { TransitionLink } from '@/components/ui/transition-link'; // <-- IMPORT ANIMASI

export function Header() {
  const [open, setOpen] = React.useState(false);
  const scrolled = useScroll(20);

  const links = [
    { label: 'Home', id: 'hero' },
    { label: 'Features', id: 'features' },
    { label: 'About', id: 'about' },
  ];

  React.useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setOpen(false);

    const targetY = sectionId === 'hero'
      ? 0
      : (() => {
          const el = document.getElementById(sectionId);
          if (!el) return 0;
          const rect = el.getBoundingClientRect();
          const headerH = 80;
          const availH = window.innerHeight - headerH;
          const elH = rect.height;
          const extra = sectionId === 'features' ? 80 : 0;
          const offset = headerH + extra + Math.max(0, (availH - elH) / 2);
          return rect.top + window.pageYOffset - offset;
        })();

    const startY = window.pageYOffset;
    const diff = targetY - startY;
    const duration = 1400;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      window.scrollTo(0, startY + diff * ease);
      if (t < 1) requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  };

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-[1000] w-full transition-all duration-500 ease-out border-b',
        scrolled && !open
          ? 'bg-[#050505]/90 backdrop-blur-lg border-white/10 py-4 shadow-[0_10px_30px_rgba(0,0,0,0.5)]' 
          : 'bg-transparent border-transparent py-6',
        open && 'bg-[#050505] border-transparent py-4'
      )}
    >
      <nav className="relative z-[1010] mx-auto flex w-full max-w-6xl items-center justify-between px-6 md:px-10">
        
        <Link 
          href="/" 
          onClick={(e) => scrollToSection(e as any, 'hero')}
          className="font-serif text-2xl tracking-widest text-zinc-100 hover:opacity-80 transition-opacity flex items-center gap-1 group"
        >
          SAKUIN
          <span className="text-emerald-500 text-3xl leading-none transition-colors group-hover:text-white">.</span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          <div className="flex items-center gap-10 mr-4">
            {links.map((link) => (
              <a
                key={link.label}
                href={`#${link.id}`}
                onClick={(e) => scrollToSection(e, link.id)}
                className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-400 hover:text-white transition-all duration-300 hover:-translate-y-0.5"
              >
                {link.label}
              </a>
            ))}
          </div>
          
          <div className="flex items-center gap-3">
            <Button
              asChild
              className="bg-transparent border-transparent text-[10px] uppercase tracking-[0.2em] text-zinc-300 hover:text-white hover:bg-white/10 transition-colors rounded-full px-6 h-10 shadow-none"
            >
              {/* TOMBOL SIGN IN DESKTOP */}
              <TransitionLink href="/login?mode=login" variant="morph">Sign In</TransitionLink>
            </Button>
            
            <Button
              asChild
              className="text-[10px] uppercase tracking-[0.2em] bg-zinc-100 text-black hover:bg-white hover:shadow-[0_0_15px_rgba(255,255,255,0.3)] hover:-translate-y-0.5 transition-all duration-300 rounded-full px-6 h-10"
            >
              {/* TOMBOL GET STARTED DESKTOP */}
              <TransitionLink href="/login?mode=register" variant="morph">Get Started</TransitionLink>
            </Button>
          </div>
        </div>

        <Button
          size="icon"
          variant="ghost"
          onClick={() => setOpen(!open)}
          className="relative z-[1020] md:hidden text-zinc-400 hover:text-white hover:bg-white/5 rounded-full border-none shadow-none bg-transparent"
        >
          <MenuToggleIcon open={open} className="size-6" duration={300} />
        </Button>
      </nav>

      <div
        className={cn(
          'fixed inset-0 z-[995] flex flex-col bg-[#050505] h-[100dvh] md:hidden transition-opacity duration-300 ease-in-out',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      >
        <div className="flex flex-col h-full justify-center px-8 pt-24 pb-12 overflow-y-auto">
          
          <div className="flex flex-col gap-8 text-center w-full mb-14">
            {links.map((link, index) => (
              <a
                key={link.label}
                href={`#${link.id}`}
                onClick={(e) => scrollToSection(e, link.id)}
                style={{ transitionDelay: `${open ? index * 100 : 0}ms` }}
                className={cn(
                  'text-3xl font-serif tracking-widest text-zinc-400 hover:text-white transition-all duration-500 py-2',
                  open ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'
                )}
              >
                {link.label}
              </a>
            ))}
          </div>

          <div 
            className={cn(
              "flex flex-col gap-4 w-full transition-all duration-700 delay-200 px-2",
              open ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            )}
          >
            <Button
              asChild
              className="w-full bg-transparent border border-zinc-600 text-white hover:bg-zinc-800 hover:text-white rounded-full uppercase tracking-[0.2em] text-xs h-14 transition-all shadow-none"
            >
              {/* TOMBOL SIGN IN MOBILE */}
              <TransitionLink href="/login?mode=login" variant="morph" onClick={() => setOpen(false)}>Sign In</TransitionLink>
            </Button>

            <Button
              asChild
              className="w-full bg-white text-black hover:bg-zinc-200 rounded-full uppercase tracking-[0.2em] text-xs h-14 hover:shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-all"
            >
              {/* TOMBOL GET STARTED MOBILE */}
              <TransitionLink href="/login?mode=register" variant="morph" onClick={() => setOpen(false)}>Get Started</TransitionLink>
            </Button>
          </div>
          
        </div>
      </div>
    </header>
  );
}