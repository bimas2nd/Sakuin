'use client';

import React, { useState } from "react";
import { Sidebar } from "@/components/ui/sidebar";
import { 
  Settings, // <-- INI DIA TERSANGKANYA YANG KETINGGALAN
  User, 
  Mail, 
  Briefcase, 
  Smartphone, 
  ShieldCheck, 
  Bell, 
  Flame, 
  CreditCard,
  LogOut,
  Save,
  MonitorSmartphone,
  Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const [savageLevel, setSavageLevel] = useState<"soft" | "realist" | "brutal">("brutal");

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white overflow-hidden font-sans relative">
      
      <Sidebar />

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 flex flex-col h-screen overflow-y-auto relative scrollbar-thin pb-20 md:pb-0">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-white/[0.02] blur-[150px] pointer-events-none -z-10" />

        {/* --- HEADER BAR --- */}
        <header className="h-28 flex flex-col md:flex-row md:items-center justify-between px-6 lg:px-10 border-b border-white/5 sticky top-0 bg-[#050505]/80 backdrop-blur-xl z-20 gap-4 py-4 md:py-0 shrink-0">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-3xl font-serif text-zinc-100 tracking-tight drop-shadow-sm">
              Account <span className="text-zinc-500 italic">Settings.</span>
            </h1>
            <p className="text-[10px] md:text-[11px] font-mono text-zinc-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <Settings size={12} className="text-cyan-400" /> Kendali Penuh di Tangan Lu
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button className="flex items-center gap-2 px-8 py-3 rounded-full bg-white text-black hover:bg-zinc-200 hover:scale-105 active:scale-95 transition-all text-xs font-bold uppercase tracking-widest shadow-[0_0_20px_rgba(255,255,255,0.1)]">
              <Save size={16} /> Simpan
            </button>
          </div>
        </header>

        {/* --- CONTENT AREA --- */}
        <div className="p-6 lg:p-10 flex flex-col gap-8 max-w-[1200px] mx-auto w-full pb-24">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* KIRI: PROFIL & PREFERENSI (SPAN 7) */}
            <div className="lg:col-span-7 flex flex-col gap-8">
              
              {/* Box 1: Informasi Personal */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <User size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Informasi Personal</h2>
                </div>

                <div className="flex flex-col gap-6">
                  {/* Foto Profil */}
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-zinc-700 to-zinc-500 flex items-center justify-center text-2xl font-serif text-white shadow-xl">
                      BB
                    </div>
                    <div className="flex flex-col gap-2">
                      <button className="px-4 py-2 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-white hover:bg-zinc-800 transition-colors">Ubah Foto</button>
                      <button className="text-[10px] font-mono text-zinc-500 hover:text-red-400 transition-colors uppercase tracking-widest">Hapus</button>
                    </div>
                  </div>

                  {/* Form Inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Nama Lengkap</label>
                      <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                        <User size={16} className="text-zinc-600 shrink-0" />
                        <input type="text" defaultValue="Bimas Buky" className="w-full bg-transparent text-sm text-white outline-none" />
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Email</label>
                      <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                        <Mail size={16} className="text-zinc-600 shrink-0" />
                        <input type="email" defaultValue="bimas.buky@student.gunadarma.ac.id" className="w-full bg-transparent text-sm text-white outline-none" />
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Pekerjaan / Status</label>
                      <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                        <Briefcase size={16} className="text-zinc-600 shrink-0" />
                        <input type="text" defaultValue="Asisten Lab Informatika" className="w-full bg-transparent text-sm text-white outline-none" />
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Nomor Telepon</label>
                      <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                        <Smartphone size={16} className="text-zinc-600 shrink-0" />
                        <input type="tel" defaultValue="+62 812-3456-7890" className="w-full bg-transparent text-sm text-white outline-none" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Box 2: Notifikasi & Tampilan */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <Bell size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Preferensi Sistem</h2>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="flex flex-col">
                      <span className="text-sm text-zinc-200">Notifikasi Pengingat Catat Kas</span>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">Dikirim jam 20:00 tiap hari</span>
                    </div>
                    {/* Toggle Switch */}
                    <div className="w-11 h-6 bg-emerald-500 rounded-full relative cursor-pointer shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                      <div className="w-4 h-4 bg-white rounded-full absolute top-1 right-1 transition-all" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="flex flex-col">
                      <span className="text-sm text-zinc-200">Laporan Mingguan Savage AI</span>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">Dikirim ke Email (Setiap Minggu)</span>
                    </div>
                    {/* Toggle Switch */}
                    <div className="w-11 h-6 bg-emerald-500 rounded-full relative cursor-pointer shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                      <div className="w-4 h-4 bg-white rounded-full absolute top-1 right-1 transition-all" />
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* KANAN: SAVAGE AI ENGINE & SECURITY (SPAN 5) */}
            <div className="lg:col-span-5 flex flex-col gap-8">
              
              {/* Box 3: Savage Engine Tuning */}
              <div className="p-8 rounded-3xl bg-black border border-red-500/30 relative overflow-hidden shadow-[0_30px_60px_rgba(239,68,68,0.05)] flex flex-col gap-6">
                <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 blur-[50px] pointer-events-none" />
                
                <div className="flex items-center gap-3 border-b border-red-900/30 pb-4 mb-2 relative z-10">
                  <Flame size={18} className="text-red-500 animate-pulse" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-red-400">Savage AI Tuning</h2>
                </div>

                <div className="flex flex-col gap-2 relative z-10">
                  <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                    Atur seberapa sadis Sakuin menganalisa dan menegur pola pengeluaran lu. Peringatan: Mode Brutal tidak disarankan buat yang gampang baper.
                  </p>
                  
                  <div className="flex flex-col gap-3">
                    <button 
                      onClick={() => setSavageLevel("soft")}
                      className={cn(
                        "w-full flex items-center justify-between p-4 rounded-xl border transition-all text-left",
                        savageLevel === "soft" ? "bg-white/10 border-white/20 text-white" : "bg-transparent border-white/5 text-zinc-500 hover:border-white/10"
                      )}
                    >
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Soft / Sopan</span>
                        <span className="text-[10px] font-mono uppercase tracking-widest">Sekadar mengingatkan</span>
                      </div>
                    </button>
                    
                    <button 
                      onClick={() => setSavageLevel("realist")}
                      className={cn(
                        "w-full flex items-center justify-between p-4 rounded-xl border transition-all text-left",
                        savageLevel === "realist" ? "bg-orange-500/10 border-orange-500/30 text-orange-400" : "bg-transparent border-white/5 text-zinc-500 hover:border-white/10"
                      )}
                    >
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Realist / Blak-blakan</span>
                        <span className="text-[10px] font-mono uppercase tracking-widest">Bicara pakai data</span>
                      </div>
                    </button>

                    <button 
                      onClick={() => setSavageLevel("brutal")}
                      className={cn(
                        "w-full flex items-center justify-between p-4 rounded-xl border transition-all text-left shadow-lg",
                        savageLevel === "brutal" ? "bg-red-500/10 border-red-500/50 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.2)]" : "bg-transparent border-white/5 text-zinc-500 hover:border-white/10"
                      )}
                    >
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Brutal / Unfiltered</span>
                        <span className="text-[10px] font-mono uppercase tracking-widest">Nyerang personal & mental</span>
                      </div>
                      {savageLevel === "brutal" && <span className="w-2 h-2 rounded-full bg-red-500 animate-ping mr-2" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Box 4: Security & Devices */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <ShieldCheck size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Keamanan & Perangkat</h2>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400"><MonitorSmartphone size={18} /></div>
                    <div className="flex flex-col flex-1">
                      <span className="text-sm font-medium text-white">Samsung Galaxy M51</span>
                      <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest mt-1">Aktif Sekarang • Jakarta</span>
                    </div>
                  </div>
                  
                  <button className="text-left text-xs font-medium text-zinc-400 hover:text-white transition-colors underline underline-offset-4 decoration-zinc-800 mt-2">
                    Ubah Password Akun
                  </button>
                </div>
              </div>

              {/* Box 5: Danger Zone */}
              <div className="p-6 rounded-3xl border border-red-900/30 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-red-500 mb-2">
                  <Trash2 size={16} />
                  <h2 className="text-sm font-mono uppercase tracking-widest">Danger Zone</h2>
                </div>
                <p className="text-xs text-zinc-500 font-light leading-relaxed">
                  Menghapus akun akan memusnahkan semua riwayat transaksi, analisis AI, dan data *ledger* lu secara permanen.
                </p>
                <button className="px-6 py-3 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white border border-red-500/20 text-xs font-bold uppercase tracking-widest transition-all mt-2 w-fit">
                  Hapus Akun Permanen
                </button>
              </div>

            </div>

          </div>
        </div>
      </main>

    </div>
  );
}