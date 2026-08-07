'use client';

import React, { useState, useEffect, Suspense, useCallback, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Lock, User, Loader2, KeyRound, Eye, EyeOff, AtSign } from "lucide-react";
import { cn } from "@/lib/utils";
import { signIn } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams, useRouter } from "next/navigation";

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;

  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const levels = [
    { label: "Weak", color: "bg-red-500", width: "w-1/4" },
    { label: "Fair", color: "bg-yellow-500", width: "w-2/4" },
    { label: "Strong", color: "bg-zinc-500", width: "w-3/4" },
    { label: "Very Strong", color: "bg-emerald-500", width: "w-full" },
  ];

  const level = levels[Math.min(score, 3) - 1] || levels[0];
  if (score === 0) return null;

  return (
    <div className="flex items-center gap-2 mt-1.5">
      <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-300", level.color, level.width)} />
      </div>
      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">{level.label}</span>
    </div>
  );
}

function FormMessage({ message }: { message: { text: string; type: "error" | "success" } | null }) {
  if (!message) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "px-3 py-2.5 rounded-md text-xs font-mono leading-relaxed border",
        message.type === "error"
          ? "bg-red-500/10 border-red-500/20 text-red-400"
          : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
      )}
    >
      {message.text}
    </motion.div>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isLogin, setIsLogin] = useState(() => searchParams.get("mode") !== "register");
  const otpSubmittedRef = useRef(false);

  useEffect(() => {
    const overlays = document.querySelectorAll('[style*="z-index: 99999"]');
    overlays.forEach((el) => {
      if (document.body.contains(el)) document.body.removeChild(el);
    });
  }, []);

  const [showOtp, setShowOtp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    otp: "",
  });
  const [message, setMessage] = useState<{ text: string; type: "error" | "success" } | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), message.type === "error" ? 5000 : 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const triggerDashboardTransition = () => {
    const size = Math.max(window.innerWidth, window.innerHeight) * 2;

    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      left: window.innerWidth / 2 + "px",
      top: window.innerHeight / 2 + "px",
      width: size + "px",
      height: size + "px",
      borderRadius: "50%",
      backgroundColor: "#050505",
      zIndex: "99999",
      transform: "translate(-50%, -50%) scale(0)",
      transition: "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)",
      pointerEvents: "none",
      willChange: "transform",
    });

    const text = document.createElement("div");
    text.innerHTML = 'SAKUIN<span style="color:#10b981">.</span>';
    Object.assign(text.style, {
      position: "absolute",
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%) scale(0.9)",
      color: "white",
      fontFamily: "serif",
      fontSize: "3rem",
      letterSpacing: "0.3em",
      opacity: "0",
      transition: "all 0.5s cubic-bezier(0.22, 1, 0.36, 1) 0.15s",
    });

    overlay.appendChild(text);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      overlay.style.transform = "translate(-50%, -50%) scale(1)";
      setTimeout(() => {
        text.style.opacity = "1";
        text.style.transform = "translate(-50%, -50%) scale(1)";
      }, 250);
    });

    setTimeout(() => {
      router.push("/dashboard");
      setTimeout(() => {
        overlay.style.opacity = "0";
        overlay.style.transition = "opacity 0.5s ease";
        setTimeout(() => {
          if (document.body.contains(overlay)) document.body.removeChild(overlay);
        }, 500);
      }, 400);
    }, 1100);
  };

  const validateRegister = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.name.trim()) {
      errors.name = "Name is required.";
    }
    if (!formData.username.trim()) {
      errors.username = "Username is required.";
    } else if (!USERNAME_REGEX.test(formData.username)) {
      errors.username = "Letters, numbers, and underscores only (3-20 characters).";
    }
    if (!formData.email.trim()) {
      errors.email = "Email is required.";
    }
    if (!formData.password) {
      errors.password = "Password is required.";
    } else if (formData.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }
    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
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
          triggerDashboardTransition();
        }
      } catch {
        setMessage({ text: "Failed to connect to server.", type: "error" });
        setIsLoading(false);
      }
    } else {
      if (!validateRegister()) {
        setIsLoading(false);
        return;
      }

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
        } catch {
          setMessage({ text: "Server error. Please try again.", type: "error" });
          setIsLoading(false);
          return;
        }

        if (!res.ok) {
          setMessage({ text: data.message, type: "error" });
        } else {
          setMessage({ text: data.message, type: "success" });
          otpSubmittedRef.current = false;
          setShowOtp(true);
        }
      } catch {
        setMessage({ text: "Failed to connect to server.", type: "error" });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleVerifyOtp = useCallback(async () => {
    if (formData.otp.length < 6 || isLoading || otpSubmittedRef.current) return;

    otpSubmittedRef.current = true;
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
        otpSubmittedRef.current = false;
      } else {
        setMessage({ text: "Account verified! You can now sign in.", type: "success" });
        setTimeout(() => {
          setShowOtp(false);
          setIsLogin(true);
          setMessage(null);
          setFormData((prev) => ({ ...prev, otp: "" }));
          otpSubmittedRef.current = false;
        }, 1500);
      }
    } catch {
      setMessage({ text: "Failed to connect to server.", type: "error" });
      otpSubmittedRef.current = false;
    } finally {
      setIsLoading(false);
    }
  }, [formData.otp, formData.email, isLoading]);

  useEffect(() => {
    if (showOtp && formData.otp.length === 6 && !isLoading && !otpSubmittedRef.current) {
      handleVerifyOtp();
    }
  }, [formData.otp, showOtp, isLoading, handleVerifyOtp]);

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    setMessage(null);
    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch {
      setMessage({ text: "Failed to sign in with Google. Please try again.", type: "error" });
      setIsGoogleLoading(false);
    }
  };

  const formVariants = {
    hidden: { opacity: 0, x: 30, filter: "blur(4px)" },
    visible: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.4 } },
    exit: { opacity: 0, x: -30, filter: "blur(4px)", transition: { duration: 0.3 } },
  } as const;

  return (
    <main className="relative min-h-screen w-full flex bg-[#050505] text-white overflow-hidden">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            input:-webkit-autofill,
            input:-webkit-autofill:hover,
            input:-webkit-autofill:focus,
            input:-webkit-autofill:active {
              -webkit-box-shadow: 0 0 0 30px #050505 inset !important;
              -webkit-text-fill-color: white !important;
              caret-color: white !important;
              transition: background-color 5000s ease-in-out 0s;
            }
          `,
        }}
      />

      {/* LEFT SIDE */}
      <div className="hidden lg:flex relative w-1/2 bg-zinc-900 flex-col justify-between p-12 overflow-hidden border-r border-white/5">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-black to-[#050505] z-0" />
        <div
          className="absolute inset-0 opacity-[0.03] mix-blend-overlay z-0"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")',
          }}
        />
        <div className="absolute top-0 left-0 w-full h-[500px] bg-white/[0.02] blur-[150px] pointer-events-none z-0" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/landing" className="font-serif tracking-widest text-2xl text-white">
            SAKUIN.
          </Link>
          <Link
            href="/landing"
            className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
          >
            <ArrowLeft size={14} /> Back
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500 mb-6 block">
            {"// The Gateway"}
          </span>
          <h2 className="text-4xl xl:text-5xl font-serif leading-[1.1] tracking-tight mb-6">
            Take <span className="text-zinc-600 italic">full control</span> <br />
            of your money.
          </h2>
          <p className="text-sm text-zinc-400 font-light leading-relaxed">
            Sakuin maps your spending patterns, stops the leaks, and puts your financial awareness back
            on track.
          </p>
        </div>
        <div className="relative z-10 text-[10px] font-mono uppercase tracking-widest text-zinc-600">
          &copy; {new Date().getFullYear()} Sakuin Financial System.
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div className="relative w-full lg:w-1/2 h-screen overflow-y-auto flex items-[safe_center] justify-center p-6 md:p-8 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <Link
          href="/landing"
          className="absolute top-6 left-6 flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-white transition-colors lg:hidden z-50"
        >
          <ArrowLeft size={14} /> Back
        </Link>

        <div className="w-full max-w-sm py-4 relative">
          <AnimatePresence mode="wait">
            {showOtp ? (
              <motion.div
                key="otp"
                variants={formVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="w-full"
              >
                <div className="mb-8 text-center lg:text-left">
                  <h1 className="text-3xl font-serif tracking-tight text-white mb-3">
                    Verify Your Email.
                  </h1>
                  <p className="text-sm text-zinc-500 font-light">
                    Enter the 6-digit code we sent to your email.
                  </p>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); handleVerifyOtp(); }} autoComplete="off" className="flex flex-col gap-4 mb-8">
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors focus-within:border-zinc-600">
                    <KeyRound size={16} className="text-zinc-500 shrink-0" />
                    <input
                      type="text"
                      name="otp"
                      value={formData.otp}
                      onChange={handleChange}
                      placeholder="6-Digit Code"
                      maxLength={6}
                      required
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      className="w-full bg-transparent text-sm text-white tracking-widest placeholder:text-zinc-600 outline-none focus:ring-0 placeholder:tracking-normal"
                    />
                  </div>
                  <FormMessage message={message} />
                  <button
                    type="submit"
                    disabled={isLoading || formData.otp.length < 6}
                    className="w-full flex items-center justify-center py-4 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : "Verify"}
                  </button>
                </form>
                <div className="text-center">
                  <p className="text-xs text-zinc-500">
                    Didn&apos;t receive the code?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setShowOtp(false);
                        setIsLogin(true);
                        setMessage(null);
                        setFormData((prev) => ({ ...prev, otp: "" }));
                        otpSubmittedRef.current = false;
                      }}
                      className="text-white font-medium hover:underline underline-offset-4 transition-all"
                    >
                      Back to sign in
                    </button>
                  </p>
                </div>
              </motion.div>

            ) : isLogin ? (
              <motion.div
                key="login"
                variants={formVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="w-full"
              >
                <div className="mb-8 text-center lg:text-left">
                  <h1 className="text-3xl font-serif tracking-tight text-white mb-3">Welcome back.</h1>
                  <p className="text-sm text-zinc-500 font-light">
                    Enter your email or username and password to continue.
                  </p>
                </div>
                <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-4 mb-8">
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors focus-within:border-zinc-600">
                    <Mail size={16} className="text-zinc-500 shrink-0" />
                    <input
                      type="text"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="Email or Username"
                      required
                      autoComplete="one-time-code"
                      data-1p-ignore="true"
                      spellCheck="false"
                      className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                    />
                  </div>
                  <div className="flex items-center gap-3 border-b border-zinc-800 py-3 h-14 transition-colors focus-within:border-zinc-600">
                    <Lock size={16} className="text-zinc-500 shrink-0" />
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Password"
                      required
                      autoComplete="new-password"
                      data-1p-ignore="true"
                      spellCheck="false"
                      className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-zinc-500 hover:text-white transition-colors focus:outline-none"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <FormMessage message={message} />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex items-center justify-center py-4 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : "Sign In"}
                  </button>
                </form>

                <div className="flex items-center gap-4 mb-6">
                  <div className="flex-1 h-px bg-zinc-800" />
                  <span className="text-[10px] font-mono uppercase text-zinc-600">Or</span>
                  <div className="flex-1 h-px bg-zinc-800" />
                </div>
                <button
                  onClick={handleGoogleLogin}
                  disabled={isGoogleLoading || isLoading}
                  className="w-full flex items-center justify-center gap-3 py-3.5 rounded-full border border-zinc-800 bg-transparent text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-all mb-10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGoogleLoading ? (
                    <Loader2 size={16} className="animate-spin text-zinc-500" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                  )}
                  {isGoogleLoading ? "Connecting..." : "Continue with Google"}
                </button>
                <div className="text-center">
                  <p className="text-xs text-zinc-500">
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setIsLogin(false);
                        setMessage(null);
                        setFieldErrors({});
                      }}
                      className="text-white font-medium hover:underline underline-offset-4 transition-all"
                    >
                      Sign up
                    </button>
                  </p>
                </div>
              </motion.div>

            ) : (
              <motion.div
                key="register"
                variants={formVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="w-full"
              >
                <div className="mb-5 text-center lg:text-left">
                  <h1 className="text-2xl font-serif tracking-tight text-white mb-2">
                    Start your journey.
                  </h1>
                  <p className="text-sm text-zinc-500 font-light">
                    Fill in your details to create your account.
                  </p>
                </div>
                <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-2.5 mb-5">
                  <div>
                    <div className="flex items-center gap-3 border-b border-zinc-800 py-2.5 h-11 transition-colors focus-within:border-zinc-600">
                      <User size={16} className="text-zinc-500 shrink-0" />
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Full Name"
                        autoComplete="one-time-code"
                        data-1p-ignore="true"
                        spellCheck="false"
                        className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                      />
                    </div>
                    {fieldErrors.name && (
                      <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">{fieldErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-3 border-b border-zinc-800 py-2.5 h-11 transition-colors focus-within:border-zinc-600">
                      <AtSign size={16} className="text-zinc-500 shrink-0" />
                      <input
                        type="text"
                        name="username"
                        value={formData.username}
                        onChange={handleChange}
                        placeholder="Username"
                        autoComplete="one-time-code"
                        data-1p-ignore="true"
                        spellCheck="false"
                        className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                      />
                    </div>
                    {fieldErrors.username && (
                      <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">{fieldErrors.username}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-3 border-b border-zinc-800 py-2.5 h-11 transition-colors focus-within:border-zinc-600">
                      <Mail size={16} className="text-zinc-500 shrink-0" />
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="Email Address"
                        autoComplete="one-time-code"
                        data-1p-ignore="true"
                        spellCheck="false"
                        className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-3 border-b border-zinc-800 py-2.5 h-11 transition-colors focus-within:border-zinc-600">
                      <Lock size={16} className="text-zinc-500 shrink-0" />
                      <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="Password"
                        autoComplete="new-password"
                        data-1p-ignore="true"
                        spellCheck="false"
                        className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-zinc-500 hover:text-white transition-colors focus:outline-none"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">
                        {fieldErrors.password}
                      </p>
                    )}
                    <PasswordStrength password={formData.password} />
                  </div>

                  <div>
                    <div className="flex items-center gap-3 border-b border-zinc-800 py-2.5 h-11 transition-colors focus-within:border-zinc-600">
                      <Lock size={16} className="text-zinc-500 shrink-0" />
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        placeholder="Confirm Password"
                        autoComplete="new-password"
                        data-1p-ignore="true"
                        spellCheck="false"
                        className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-0"
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-zinc-500 hover:text-white transition-colors focus:outline-none"
                      >
                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>

                  <FormMessage message={message} />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex items-center justify-center py-3.5 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : "Create Account"}
                  </button>
                </form>

                <div className="flex items-center gap-4 mb-5">
                  <div className="flex-1 h-px bg-zinc-800" />
                  <span className="text-[10px] font-mono uppercase text-zinc-600">Or</span>
                  <div className="flex-1 h-px bg-zinc-800" />
                </div>
                <button
                  onClick={handleGoogleLogin}
                  disabled={isGoogleLoading || isLoading}
                  className="w-full flex items-center justify-center gap-3 py-3.5 rounded-full border border-zinc-800 bg-transparent text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-all mb-5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGoogleLoading ? (
                    <Loader2 size={16} className="animate-spin text-zinc-500" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                  )}
                  {isGoogleLoading ? "Connecting..." : "Continue with Google"}
                </button>
                <div className="text-center">
                  <p className="text-xs text-zinc-500">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setIsLogin(true);
                        setMessage(null);
                        setFieldErrors({});
                      }}
                      className="text-white font-medium hover:underline underline-offset-4 transition-all"
                    >
                      Sign in
                    </button>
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

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
