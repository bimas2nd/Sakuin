'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

interface TransitionLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: React.ReactNode;
}

export function TransitionLink({ href, children, className, onClick, ...props }: TransitionLinkProps) {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    
    // Kalau ada fungsi onClick bawaan (misal buat nutup menu HP), jalanin dulu
    if (onClick) onClick(e);

    // 1. Bikin layar hitam penutup (Curtain)
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      backgroundColor: '#050505',
      zIndex: '99999',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transform: 'translateY(100%)',
      transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)'
    });

    // 2. Bikin Teks Logo Animasi
    const text = document.createElement('div');
    text.innerHTML = 'SAKUIN<span style="color:#10b981">.</span>';
    Object.assign(text.style, {
      color: 'white',
      fontFamily: 'serif',
      fontSize: '2.5rem',
      letterSpacing: '0.3em',
      opacity: '0',
      transform: 'scale(0.9) translateY(20px)',
      transition: 'all 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
      textShadow: '0 0 40px rgba(255,255,255,0.3)'
    });
    
    overlay.appendChild(text);
    document.body.appendChild(overlay);

    // 3. Jalankan Animasi Nutup Layar
    requestAnimationFrame(() => {
      overlay.style.transform = 'translateY(0)';
      
      // Munculin teks agak delay dikit biar mulus
      setTimeout(() => {
        text.style.opacity = '1';
        text.style.transform = 'scale(1) translateY(0)';
      }, 300);
    });

    // 4. Pindah Halaman & Buka Layarnya Lagi
    setTimeout(() => {
      // Perintah pindah rute di Next.js
      router.push(href);

      // KUNCI FIX: Jeda waktu (1000ms) buat mastiin halaman login UDAH RENDER 100%
      setTimeout(() => {
        // Teksnya dibikin ngilang pelan-pelan dulu
        text.style.opacity = '0';
        text.style.transform = 'scale(0.9) translateY(-20px)';
        
        // Setelah teks ngilang, baru layarnya ditarik ke atas
        setTimeout(() => {
          overlay.style.transform = 'translateY(-100%)';
          
          // Bersihin elemen dari browser setelah animasi selesai
          setTimeout(() => {
            if (document.body.contains(overlay)) {
              document.body.removeChild(overlay);
            }
          }, 700);
        }, 300); // Delay sebelum narik layar ke atas

      }, 1000); // <-- INI YANG GW GEDEIN BIAR GA BOCOR
    }, 1200); // Durasi logo nongkrong di layar
  };

  return (
    <a href={href} onClick={handleClick} className={className} {...props}>
      {children}
    </a>
  );
}