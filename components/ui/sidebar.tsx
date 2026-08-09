'use client';

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  ArrowRightLeft,
  Wallet,
  BarChart3,
  LogOut,
  Flame,
  Plus,
  Home,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuickAdd } from "@/components/quick-add-provider";

interface SidebarProps {
  hideLogo?: boolean;
  onCreateTransaction?: () => void;
  onCreateWallet?: () => void;
}

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Transactions", href: "/transactions", icon: ArrowRightLeft },
  { name: "Wallets", href: "/wallet", icon: Wallet },
  { name: "Reports", href: "/report", icon: BarChart3 },
  { name: "Savage AI", href: "/savage", icon: Flame },
];

const mobileNavLeft = [
  { name: "Home", href: "/dashboard", icon: Home },
  { name: "Transactions", href: "/transactions", icon: ArrowRightLeft },
  { name: "Reports", href: "/report", icon: BarChart3 },
];

const mobileNavRight = [
  { name: "Savage AI", href: "/savage", icon: Flame },
  { name: "Wallets", href: "/wallet", icon: Wallet },
  { name: "Profile", href: "/profile", icon: User },
];

export function Sidebar({ hideLogo, onCreateTransaction, onCreateWallet }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { openTransaction: quickAddTransaction, openWallet: quickAddWallet } = useQuickAdd();
  const [showActions, setShowActions] = useState(false);

  const userName = session?.user?.name || "Buddy";
  const userUsername = session?.user?.username;
  const userEmail = session?.user?.email || "Sakuin User";
  const userImage = session?.user?.image;

  const handleTransaction = () => {
    setShowActions(false);
    if (onCreateTransaction) {
      onCreateTransaction();
    } else {
      quickAddTransaction();
    }
  };

  const handleWallet = () => {
    setShowActions(false);
    if (onCreateWallet) {
      onCreateWallet();
    } else {
      quickAddWallet();
    }
  };

  return (
    <>
      {/* ============================== */}
      {/* DESKTOP SIDEBAR (md+)         */}
      {/* ============================== */}
      <aside className="w-64 h-full border-r border-white/5 bg-[#050505] flex-col hidden md:flex z-40 shrink-0 overflow-hidden">

        {!hideLogo && (
          <div className="h-28 flex items-center px-8 border-b border-white/5 shrink-0">
            <h1 className="text-2xl font-serif tracking-widest text-white">
              SAKUIN<span className="text-emerald-500">.</span>
            </h1>
          </div>
        )}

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
                {isActive && (
                  <motion.div
                    layoutId="active-sidebar-tab"
                    className="absolute inset-0 bg-white/10 rounded-xl -z-10 shadow-sm"
                    initial={false}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}

                {!isActive && (
                  <div className="absolute inset-0 rounded-xl bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity -z-10" />
                )}

                <Icon size={18} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5 shrink-0 flex flex-col gap-3">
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
                {userUsername ? (
                  <span className="text-[10px] text-emerald-500/70 truncate">@{userUsername}</span>
                ) : (
                  <span className="text-[10px] text-zinc-500 truncate">{userEmail}</span>
                )}
              </div>
            </div>

            <div className="p-1.5 rounded-lg text-zinc-500 group-hover:text-white transition-colors shrink-0">
              <LayoutDashboard size={14} className="group-hover:rotate-90 transition-transform duration-500" />
            </div>
          </Link>

          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-red-500/10 text-red-500 hover:bg-red-500/20 hover:text-red-400 transition-colors text-[10px] font-bold uppercase tracking-widest group"
          >
            <LogOut size={16} className="group-hover:-translate-x-1 transition-transform" /> Logout
          </button>
        </div>
      </aside>

      {/* ============================== */}
      {/* MOBILE BOTTOM NAV (<md)        */}
      {/* ============================== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#050505]/95 backdrop-blur-xl border-t border-white/5 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-center h-16 px-1 gap-0">
          {mobileNavLeft.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 flex-1 h-14 rounded-2xl transition-colors z-10",
                  isActive ? "text-white" : "text-zinc-500"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-mobile-tab"
                    className="absolute inset-1 bg-white/10 rounded-2xl -z-10"
                    initial={false}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                <Icon size={18} />
                <span className="text-[8px] font-medium leading-tight">{item.name}</span>
              </Link>
            );
          })}

          {/* CENTER: ACTION BUTTON */}
          <button
            onClick={() => setShowActions(true)}
            className="relative -mt-6 w-13 h-13 min-w-[52px] min-h-[52px] rounded-full bg-emerald-500 flex items-center justify-center text-black shadow-[0_0_20px_rgba(16,185,129,0.4)] hover:bg-emerald-400 active:scale-95 transition-all z-20"
          >
            <Plus size={24} strokeWidth={2.5} />
          </button>

          {mobileNavRight.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 flex-1 h-14 rounded-2xl transition-colors z-10",
                  isActive ? "text-white" : "text-zinc-500"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-mobile-tab"
                    className="absolute inset-1 bg-white/10 rounded-2xl -z-10"
                    initial={false}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                <Icon size={18} />
                <span className="text-[8px] font-medium leading-tight">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ============================== */}
      {/* MOBILE: ACTION BOTTOM SHEET    */}
      {/* ============================== */}
      <AnimatePresence>
        {showActions && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setShowActions(false)}
              className="md:hidden fixed inset-0 bg-black/60 z-[60]"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              className="md:hidden fixed bottom-0 left-0 right-0 z-[61] bg-[#0a0a0a] border-t border-white/5 rounded-t-3xl px-4 pb-8 pt-3"
            >
              {/* Handle */}
              <div className="w-8 h-1 bg-zinc-700 rounded-full mx-auto mb-5" />

              <div className="flex flex-col gap-2">
                <button
                  onClick={handleTransaction}
                  className="flex items-center gap-4 w-full p-4 rounded-2xl bg-[#050505] border border-white/5 hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/10 flex items-center justify-center text-emerald-400">
                    <ArrowRightLeft size={18} />
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-medium text-zinc-100">Add Transaction</span>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Record income or expense</span>
                  </div>
                </button>

                <button
                  onClick={handleWallet}
                  className="flex items-center gap-4 w-full p-4 rounded-2xl bg-[#050505] border border-white/5 hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/10 flex items-center justify-center text-blue-400">
                    <Wallet size={18} />
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-medium text-zinc-100">Add Wallet</span>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Create a new account</span>
                  </div>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
