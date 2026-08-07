'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

interface TransitionLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: React.ReactNode;
  variant?: 'curtain' | 'morph';
}

export function TransitionLink({ href, children, className, onClick, variant = 'curtain', ...props }: TransitionLinkProps) {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (onClick) onClick(e);

    if (variant === 'morph') {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const size = Math.max(window.innerWidth, window.innerHeight) * 2;

      const overlay = document.createElement('div');
      Object.assign(overlay.style, {
        position: 'fixed',
        left: cx + 'px',
        top: cy + 'px',
        width: size + 'px',
        height: size + 'px',
        borderRadius: '50%',
        backgroundColor: '#050505',
        zIndex: '99999',
        transform: 'translate(-50%, -50%) scale(0)',
        transition: 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
        pointerEvents: 'none',
        willChange: 'transform',
      });

      document.body.appendChild(overlay);

      requestAnimationFrame(() => {
        overlay.style.transform = 'translate(-50%, -50%) scale(1)';
      });

      setTimeout(() => {
        router.push(href);
        setTimeout(() => {
          overlay.style.opacity = '0';
          overlay.style.transition = 'opacity 0.4s ease';
          setTimeout(() => {
            if (document.body.contains(overlay)) document.body.removeChild(overlay);
          }, 400);
        }, 300);
      }, 700);
      return;
    }

    // curtain variant (existing)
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
      transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
    });

    const text = document.createElement('div');
    text.innerHTML = 'SAKUIN<span style="color:#ffffff">.</span>';
    Object.assign(text.style, {
      color: 'white',
      fontFamily: 'serif',
      fontSize: '2.5rem',
      letterSpacing: '0.3em',
      opacity: '0',
      transform: 'scale(0.9) translateY(20px)',
      transition: 'all 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
      textShadow: '0 0 40px rgba(255,255,255,0.3)',
    });

    overlay.appendChild(text);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      overlay.style.transform = 'translateY(0)';
      setTimeout(() => {
        text.style.opacity = '1';
        text.style.transform = 'scale(1) translateY(0)';
      }, 300);
    });

    setTimeout(() => {
      router.push(href);
      setTimeout(() => {
        text.style.opacity = '0';
        text.style.transform = 'scale(0.9) translateY(-20px)';
        setTimeout(() => {
          overlay.style.transform = 'translateY(-100%)';
          setTimeout(() => {
            if (document.body.contains(overlay)) document.body.removeChild(overlay);
          }, 700);
        }, 300);
      }, 1000);
    }, 1200);
  };

  return (
    <a href={href} onClick={handleClick} className={className} {...props}>
      {children}
    </a>
  );
}
