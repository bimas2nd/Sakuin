'use client';

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react"; 
import { motion } from "framer-motion"; // <-- PENTING: Import framer-motion
import { 
  LayoutDashboard, 
  ArrowRightLeft, 
  Wallet, 
  Settings, 
  LogOut,
  Flame
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession(); 

  const userName = session?.user?.name || "Bosku";
  const userEmail = session?.user?.email || "User Sakuin.";
  const userImage = session?.user?.image;

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Transaksi", href: "/transactions", icon: ArrowRightLeft }, 
    { name: "Dompet", href: "/wallet", icon: Wallet },
    { name: "Analisis", href: "/analytics", icon: Settings }, 
    { name: "Savage AI", href: "/savage", icon: Flame }, 
  ];

  return (
    <aside className="w-64 h-screen border-r border-white/5 bg-[#050505] flex-col hidden md:flex z-50">
      
      {/* --- LOGO --- */}
      <div className="h-28 flex items-center px-8 border-b border-white/5 shrink-0">
        <h1 className="text-2xl font-serif tracking-widest text-white">
          SAKUIN<span className="text-emerald-500">.</span>
        </h1>
      </div>

      {/* --- MENU NAVIGASI (DENGAN ANIMASI SLIDING) --- */}
      <nav className="flex-1 py-8 px-4 flex flex-col gap-2 overflow-y-auto relative">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          
          return (
            <Link 
              key={item.name} 
              href={item.href}
              className={cn(
                "relative flex items-center gap-3 px-4 py-3 rounded-xl transition-colors text-sm font-medium z-10 group",
                isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              {/* EFEK SLIDING BACKGROUND DENGAN FRAMER MOTION */}
              {isActive && (
                <motion.div 
                  layoutId="active-sidebar-tab"
                  className="absolute inset-0 bg-white/10 rounded-xl -z-10 shadow-sm"
                  initial={false}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}

              {/* Hover effect fallback kalo ga aktif */}
              {!isActive && (
                <div className="absolute inset-0 rounded-xl bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity -z-10" />
              )}

              <Icon size={18} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* --- PROFIL & LOGOUT --- */}
      <div className="p-4 border-t border-white/5 shrink-0 flex flex-col gap-3">
        
        {/* INFO AKUN (Link ke Profile) */}
        <Link 
          href="/profile"
          className="flex items-center justify-between p-3 bg-zinc-900/30 border border-white/5 rounded-2xl hover:bg-zinc-900/80 transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center overflow-hidden shrink-0 group-hover:border-emerald-500/50 transition-colors">
              {userImage ? (
                <img src={userImage} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span className="font-mono text-xs text-zinc-400 font-bold uppercase group-hover:text-emerald-400 transition-colors">
                  {userName.charAt(0)}
                </span>
              )}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-xs font-medium text-white truncate">{userName}</span>
              <span className="text-[10px] text-zinc-500 truncate">{userEmail}</span>
            </div>
          </div>
          
          <div className="p-1.5 rounded-lg text-zinc-500 group-hover:text-white transition-colors shrink-0">
            <Settings size={14} className="group-hover:rotate-90 transition-transform duration-500" />
          </div>
        </Link>

        {/* Tombol Logout */}
        <button 
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-red-500/10 text-red-500 hover:bg-red-500/20 hover:text-red-400 transition-colors text-[10px] font-bold uppercase tracking-widest group"
        >
          <LogOut size={16} className="group-hover:-translate-x-1 transition-transform" /> Logout
        </button>
      </div>
      
    </aside>
  );
}