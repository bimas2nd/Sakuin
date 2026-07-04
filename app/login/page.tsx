'use client';

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Lock, User, Loader2, KeyRound, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { signIn } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [showOtp, setShowOtp] = useState(false);
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "", email: "", password: "", confirmPassword: "", otp: ""
  });
  const [message, setMessage] = useState<{ text: string; type: "error" | "success" } | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // --- ANIMASI PINDAH KE DASHBOARD (Curtain Sweep) ---
  const triggerDashboardTransition = () => {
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

    const text = document.createElement('div');
    text.innerHTML = 'ACCESS GRANTED<span style="color:#10b981">.</span>';
    Object.assign(text.style, {
      color: 'white',
      fontFamily: 'monospace',
      fontSize: '2rem',
      letterSpacing: '0.2em',
      opacity: '0',
      transform: 'scale(0.9) translateY(20px)',
      transition: 'all 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
      textShadow: '0 0 30px rgba(16,185,129,0.5)'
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
      window.location.href = "/dashboard";
    }, 1500); 
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    if (isLogin) {
      try {
        const res = await signIn("credentials", {
          redirect: false,
          email: formData.email,
          password: formData.password,
        });

        if (res?.error) {
          setMessage({ text: res.error, type: "error" });
          setIsLoading(false);
        } else {
          // Trigger Animasi Keren sebelum pindah ke Dashboard
          triggerDashboardTransition();
        }
      } catch (error) {
        setMessage({ text: "Gagal nyambung ke server nih.", type: "error" });
        setIsLoading(false);
      }
      
    } else {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });

        const text = await res.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch (err) {
          setMessage({ text: "Server error, coba lagi nanti.", type: "error" });
          setIsLoading(false);
          return;
        }

        if (!res.ok) {
          setMessage({ text: data.message, type: "error" });
        } else {
          setMessage({ text: data.message, type: "success" });
          setShowOtp(true); 
        }
      } catch (error) {
        setMessage({ text: "Gagal nyambung ke server nih.", type: "error" });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email, otp: formData.otp }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessage({ text: data.message, type: "error" });
      } else {
        setMessage({ text: "Akun aktif! Silakan Sign In.", type: "success" });
        setTimeout(() => {
          setShowOtp(false);
          setIsLogin(true); 
          setMessage(null);
        }, 1500); 
      }
    } catch (error) {
      setMessage({ text: "Gagal nyambung ke server nih.", type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch (error) {
      setIsGoogleLoading(false);
    }
  };

  const formVariants = {
    hidden: { opacity: 0, x: 30, filter: "blur(4px)" },
    visible: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.4, ease: "easeOut" } },
    exit: { opacity: 0, x: -30, filter: "blur(4px)", transition: { duration: 0.3, ease: "easeIn" } }
  };

  return (
    <main className="relative min-h-screen w-full flex bg-[#050505] text-white overflow-hidden">
      
      <style dangerouslySetInnerHTML={{__html: `
        input:-webkit-autofill,
        input:-webkit-autofill:hover, 
        input:-webkit-autofill:focus, 
        input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 30px #050505 inset !important;
          -webkit-text-fill-color: white !important;
          caret-color: white !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `}} />

      {/* BAGIAN KIRI */}
      <div className="hidden lg:flex relative w-1/2 bg-zinc-900 flex-col justify-between p-12 overflow-hidden border-r border-white/5">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-black to-[#050505] z-0" />
        <div 
          className="absolute inset-0 opacity-[0.03] mix-blend-overlay z-0"
          style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }}
        />
        <div className="absolute top-0 left-0 w-full h-[500px] bg-white/[0.02] blur-[150px] pointer-events-none z-0" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="font-serif tracking-widest text-2xl text-white">SAKUIN.</Link>
          <Link href="/" className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-zinc-500 hover:text-white transition-colors">
            <ArrowLeft size={14} /> Kembali
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500 mb-6 block">// The Gateway</span>
          <h2 className="text-4xl xl:text-5xl font-serif leading-[1.1] tracking-tight mb-6">
            Ambil alih <br /><span className="text-zinc-600 italic">kendali penuh</span> <br />atas dompet lu.
          </h2>
          <p className="text-sm text-zinc-400 font-light leading-relaxed">
            Sakuin membantu memetakan pola pengeluaran, menghentikan kebocoran dana, dan mengembalikan kesadaran finansial lu.
          </p>
        </div>
        <div className="relative z-10 text-[10px] font-mono uppercase tracking-widest text-zinc-600">
          © {new Date().getFullYear()} Sakuin Financial System.
        </div>
      </div>

      {/* BAGIAN KANAN */}
      <div className="relative w-full lg:w-1/2 flex items-center justify-center p-6 md:p-12 h-screen overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        
        <Link href="/" className="absolute top-6 left-6 flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-white transition-colors lg:hidden z-50">
          <ArrowLeft size={14} /> Kembali
        </Link>

        <div className="w-full max-w-sm py-10 relative">
          
          {message && (
            <div className={cn("p-3 mb-6 rounded-md text-xs font-mono border absolute top-0 left-0 w-full z-50", message.type === "error" ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-green-500/10 border-green-500/20 text-green-400")}>
              {message.text}
            </div>
          )}

          <AnimatePresence mode="wait">
            
            {showOtp ? (
              <motion.div key="otp" variants={formVariants} initial="hidden" animate="visible" exit="exit" className="w-full pt-10">
                {/* 1. LAYAR OTP */}
                <div className="mb-8 text-center lg:text-left">
                  <h1 className="text-3xl font-serif tracking-tight text-white mb-3">Verifikasi Email.</h1>
                  <p className="text-sm text-zinc-500 font-light">Masukkan 6 digit kode yang barusan dikirim ke email lu.</p>
                </div>
                <form onSubmit={handleVerifyOtp} autoComplete="off" className="flex flex-col gap-4 mb-8">
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <KeyRound size={16} className="text-zinc-500 shrink-0" />
                    <input 
                      type="text" name="otp" value={formData.otp} onChange={handleChange} placeholder="Kode 6 Digit" maxLength={6} required autoComplete="off"
                      className="w-full bg-transparent text-sm text-white tracking-widest placeholder:text-zinc-600 outline-none focus:ring-0 placeholder:tracking-normal"
                    />
                  </div>
                  <button type="submit" disabled={isLoading || formData.otp.length < 6} className="w-full flex items-center justify-center py-4 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all mt-2 disabled:opacity-70">
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : "Verifikasi"}
                  </button>
                </form>
              </motion.div>

            ) : isLogin ? (
              <motion.div key="login" variants={formVariants} initial="hidden" animate="visible" exit="exit" className="w-full pt-10">
                {/* 2. LAYAR LOGIN */}
                <div className="mb-8 text-center lg:text-left">
                  <h1 className="text-3xl font-serif tracking-tight text-white mb-3">Welcome back.</h1>
                  <p className="text-sm text-zinc-500 font-light">Masukkan kredensial lu buat ngakses dashboard.</p>
                </div>
                <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-4 mb-8">
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <Mail size={16} className="text-zinc-500 shrink-0" />
                    <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="Alamat Email" required autoComplete="off" spellCheck="false" className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0" />
                  </div>
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <Lock size={16} className="text-zinc-500 shrink-0" />
                    <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="Password" required autoComplete="new-password" spellCheck="false" className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0" />
                    <button type="button" tabIndex={-1} onClick={() => setShowPassword(!showPassword)} className="text-zinc-500 hover:text-white transition-colors focus:outline-none">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <div className="text-right h-6 opacity-100 mt-1">
                    <a href="#" className="text-[10px] font-mono text-zinc-500 hover:text-white transition-colors">Lupa password?</a>
                  </div>
                  <button type="submit" disabled={isLoading} className="w-full flex items-center justify-center py-4 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] mt-2 disabled:opacity-70">
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : "Sign In"}
                  </button>
                </form>

                <div className="flex items-center gap-4 mb-6">
                  <div className="flex-1 h-px bg-zinc-800" />
                  <span className="text-[10px] font-mono uppercase text-zinc-600">Atau</span>
                  <div className="flex-1 h-px bg-zinc-800" />
                </div>
                <button onClick={handleGoogleLogin} disabled={isGoogleLoading || isLoading} className="w-full flex items-center justify-center gap-3 py-3.5 rounded-full border border-zinc-800 bg-transparent text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-all mb-10 disabled:opacity-50">
                  {isGoogleLoading ? <Loader2 size={16} className="animate-spin text-zinc-500" /> : <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>}
                  {isGoogleLoading ? "Menghubungkan..." : "Lanjutkan dengan Google"}
                </button>
                <div className="text-center">
                  <p className="text-xs text-zinc-500">
                    Belum punya akun Sakuin? <button type="button" onClick={() => { setIsLogin(false); setMessage(null); }} className="text-white font-medium hover:underline underline-offset-4 transition-all">Daftar di sini</button>
                  </p>
                </div>
              </motion.div>

            ) : (
              <motion.div key="register" variants={formVariants} initial="hidden" animate="visible" exit="exit" className="w-full pt-10">
                {/* 3. LAYAR REGISTER */}
                <div className="mb-8 text-center lg:text-left">
                  <h1 className="text-3xl font-serif tracking-tight text-white mb-3">Mulai perjalanan.</h1>
                  <p className="text-sm text-zinc-500 font-light">Lengkapi data diri lu dan stop jadi ATM berjalan.</p>
                </div>
                <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-4 mb-8">
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <User size={16} className="text-zinc-500 shrink-0" />
                    <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="Nama Lengkap" autoComplete="off" spellCheck="false" className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"/>
                  </div>
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <Mail size={16} className="text-zinc-500 shrink-0" />
                    <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="Alamat Email" required autoComplete="off" spellCheck="false" className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0" />
                  </div>
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <Lock size={16} className="text-zinc-500 shrink-0" />
                    <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="Password" required autoComplete="new-password" spellCheck="false" className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0" />
                    <button type="button" tabIndex={-1} onClick={() => setShowPassword(!showPassword)} className="text-zinc-500 hover:text-white transition-colors focus:outline-none">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors">
                    <Lock size={16} className="text-zinc-500 shrink-0" />
                    <input type={showConfirmPassword ? "text" : "password"} name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} placeholder="Ulangi Password" autoComplete="new-password" spellCheck="false" className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0" />
                    <button type="button" tabIndex={-1} onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="text-zinc-500 hover:text-white transition-colors focus:outline-none">
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  
                  <button type="submit" disabled={isLoading} className="w-full flex items-center justify-center py-4 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] mt-2 disabled:opacity-70">
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : "Create Account"}
                  </button>
                </form>

                <div className="flex items-center gap-4 mb-6">
                  <div className="flex-1 h-px bg-zinc-800" />
                  <span className="text-[10px] font-mono uppercase text-zinc-600">Atau</span>
                  <div className="flex-1 h-px bg-zinc-800" />
                </div>
                <button onClick={handleGoogleLogin} disabled={isGoogleLoading || isLoading} className="w-full flex items-center justify-center gap-3 py-3.5 rounded-full border border-zinc-800 bg-transparent text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-all mb-10 disabled:opacity-50">
                  {isGoogleLoading ? <Loader2 size={16} className="animate-spin text-zinc-500" /> : <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>}
                  {isGoogleLoading ? "Menghubungkan..." : "Lanjutkan dengan Google"}
                </button>
                <div className="text-center">
                  <p className="text-xs text-zinc-500">
                    Udah punya akun? <button type="button" onClick={() => { setIsLogin(true); setMessage(null); }} className="text-white font-medium hover:underline underline-offset-4 transition-all">Masuk sekarang</button>
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}