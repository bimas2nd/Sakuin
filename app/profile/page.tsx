'use client';

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import { Sidebar } from "@/components/ui/sidebar";
import { motion, AnimatePresence } from "framer-motion";
import Cropper from "react-easy-crop";
import { getCroppedImg } from "@/lib/cropImage";
import {
  User,
  Mail,
  Camera,
  Save,
  Loader2,
  Check,
  Calendar,
  ArrowRightLeft,
  Wallet,
  X,
  AlertCircle,
  Lock,
  ShieldCheck,
  Download,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Eye,
  EyeOff,
  CreditCard,
  Globe,
  KeyRound,
  Crop,
  AtSign,
  LogOut,
} from "lucide-react";
import { cn, getLocalDateKey } from "@/lib/utils";

type ProfileData = {
  id: string;
  username: string | null;
  name: string;
  email: string;
  image: string | null;
  createdAt: string;
  hasPassword: boolean;
  providers: string[];
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  _count: { transactions: number; wallets: number };
};

export default function ProfilePage() {
  const { update } = useSession();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [image, setImage] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [isExporting, setIsExporting] = useState(false);

  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [isCropping, setIsCropping] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/user/profile");
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        setName(data.name || "");
        setEmail(data.email || "");
        setImage(data.image || null);
      }
    } catch {
      console.error("Failed to fetch profile");
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProfile();
  }, []);

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCropModalOpen(true);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const onCropComplete = useCallback((_: unknown, areaPixels: { x: number; y: number; width: number; height: number }) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleCropConfirm = async () => {
    if (!croppedAreaPixels || !cropImageSrc) return;
    setIsCropping(true);
    setError("");

    try {
      const croppedBlob = await getCroppedImg(cropImageSrc, croppedAreaPixels);
      const file = new File([croppedBlob], "avatar.jpg", { type: "image/jpeg" });

      const formData = new FormData();
      formData.append("file", file);
      if (image) formData.append("oldUrl", image);

      const res = await fetch("/api/user/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Failed to upload photo");
        return;
      }

      const imageUrl = data.url;
      if (!imageUrl) {
        setError("Failed to get image URL");
        return;
      }

      const putRes = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: imageUrl }),
      });

      if (!putRes.ok) {
        setError("Photo uploaded but failed to save to profile");
        return;
      }

      setImage(imageUrl);
      setCropModalOpen(false);
      await update();
    } catch {
      setError("An error occurred during upload");
    } finally {
      setIsCropping(false);
    }
  };

  const handleRemovePhoto = async () => {
    setIsUploading(true);
    setError("");

    try {
      const putRes = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: null }),
      });

      if (!putRes.ok) {
        setError("Failed to remove photo");
        return;
      }

      setImage(null);
      await update();
    } catch {
      setError("Failed to remove photo");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError("");
    setSaveSuccess(false);

    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.message || "Failed to save changes");
        return;
      }

      await update();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setError("An error occurred while saving");
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setIsChangingPassword(true);
    setError("");
    setPasswordSuccess(false);

    try {
      const res = await fetch("/api/user/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Failed to change password");
        return;
      }

      setPasswordSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch {
      setError("An error occurred while changing password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const res = await fetch("/api/transactions");
      if (!res.ok) throw new Error("Failed to fetch transactions");

      const transactions = await res.json();
      if (!transactions.length) {
        setError("No transactions to export");
        return;
      }

      const escapeCSV = (val: string) => {
        if (val.includes(",") || val.includes('"') || val.includes("\n")) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      };

      const fmtIDR = (n: number) =>
        "Rp" + n.toLocaleString("id-ID");

      const typeLabel = (t: string) =>
        t === "income" ? "Income" : t === "expense" ? "Expense" : "Transfer";

      const sorted = [...transactions].sort(
        (a: Record<string, unknown>, b: Record<string, unknown>) =>
          new Date(b.date as string).getTime() - new Date(a.date as string).getTime()
      );

      const rows: string[][] = sorted.map((tx: Record<string, unknown>) => {
        const wallet = tx.wallet as Record<string, unknown> | undefined;
        const d = new Date(tx.date as string);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const amt = Number(tx.amount);
        return [
          dateStr,
          typeLabel(tx.type as string),
          String(tx.title),
          String(tx.category),
          fmtIDR(amt),
          (tx.type as string) === "expense" ? `-${fmtIDR(amt)}` : fmtIDR(amt),
          (wallet?.name as string) || "-",
        ];
      });

      const totalIncome = sorted
        .filter((tx: Record<string, unknown>) => tx.type === "income")
        .reduce((sum: number, tx: Record<string, unknown>) => sum + Number(tx.amount), 0);
      const totalExpense = sorted
        .filter((tx: Record<string, unknown>) => tx.type === "expense")
        .reduce((sum: number, tx: Record<string, unknown>) => sum + Number(tx.amount), 0);

      const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

      const headers = ["Date", "Type", "Title", "Category", "Nominal", "Running Total", "Wallet"];
      const lines: string[] = [];

      lines.push(`"SAKUIN Transaction Report"`);
      lines.push(`"Exported on","${today}"`);
      lines.push(`"Total Transactions","${sorted.length}"`);
      lines.push("");
      lines.push(headers.map(escapeCSV).join(","));
      lines.push(...rows.map((row) => row.map(escapeCSV).join(",")));
      lines.push("");
      lines.push(`"TOTAL","","","","","","Income: ${fmtIDR(totalIncome)}  |  Expense: ${fmtIDR(totalExpense)}  |  Net: ${fmtIDR(totalIncome - totalExpense)}"`);

      const csvContent = "\uFEFF" + lines.join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sakuin-transactions-${getLocalDateKey()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError("Failed to export data");
    } finally {
      setIsExporting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const userInitial = name ? name.charAt(0).toUpperCase() : "?";

  return (
    <div className="flex h-[100dvh] w-full bg-[#050505] text-white overflow-hidden font-sans relative">
      <Sidebar />

      <main className="flex-1 flex flex-col h-[100dvh] overflow-y-auto relative pb-20 md:pb-0">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] bg-white/[0.02] blur-[150px] pointer-events-none -z-10" />

        {/* HEADER */}
        <header className="h-28 flex flex-col md:flex-row md:items-center justify-between px-6 lg:px-10 border-b border-white/5 sticky top-0 bg-[#050505]/80 backdrop-blur-xl z-20 gap-4 py-4 md:py-0 shrink-0">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-3xl font-serif text-zinc-100 tracking-tight drop-shadow-sm">
              My <span className="text-zinc-500 italic">Profile.</span>
            </h1>
            <p className="text-[10px] md:text-[11px] font-mono text-zinc-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <User size={12} className="text-emerald-400" /> Manage your account information
            </p>
          </div>
        </header>

        {/* CONTENT */}
        <div className="p-6 lg:p-10 flex flex-col gap-8 max-w-[1200px] mx-auto w-full pb-24">
          
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex items-center gap-3 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
              >
                <AlertCircle size={16} />
                {error}
                <button onClick={() => setError("")} className="ml-auto text-red-500 hover:text-red-400">
                  <X size={14} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

            {/* KIRI: Foto + Personal + Password (SPAN 7) */}
            <div className="lg:col-span-7 flex flex-col gap-8">

              {/* FOTO PROFIL + PERSONAL INFO — merged */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <User size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Personal Information</h2>
                </div>

                {/* Avatar row */}
                <div className="flex items-center gap-6">
                  <div className="relative group">
                    <div
                      className={cn(
                        "w-24 h-24 rounded-full flex items-center justify-center text-3xl font-serif overflow-hidden border-2 transition-colors",
                        image ? "border-zinc-700 group-hover:border-emerald-500/50" : "bg-gradient-to-tr from-zinc-700 to-zinc-500 border-transparent"
                      )}
                    >
                      {image ? (
                        <img src={image} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-white">{userInitial}</span>
                      )}
                    </div>

                    {isUploading && (
                      <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center">
                        <Loader2 size={24} className="text-white animate-spin" />
                      </div>
                    )}

                    <button
                      onClick={handleAvatarClick}
                      disabled={isUploading}
                      className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-black hover:bg-emerald-400 transition-colors shadow-lg disabled:opacity-50"
                    >
                      <Camera size={14} />
                    </button>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      onClick={handleAvatarClick}
                      disabled={isUploading}
                      className="px-5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs font-medium text-white hover:bg-zinc-800 hover:border-white/20 transition-all disabled:opacity-50"
                    >
                      {isUploading ? "Uploading..." : "Change Photo"}
                    </button>
                    {image && (
                      <button
                        onClick={handleRemovePhoto}
                        disabled={isUploading}
                        className="text-[10px] font-mono text-zinc-500 hover:text-red-400 transition-colors uppercase tracking-widest disabled:opacity-50"
                      >
                        Remove Photo
                      </button>
                    )}
                    <p className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">
                      JPG, PNG, WebP, GIF — Max 2MB
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>

                {/* Form Inputs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Full Name</label>
                    <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                      <User size={16} className="text-zinc-600 shrink-0" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your name"
                        className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Username</label>
                    <div className="flex items-center gap-3 border-b border-zinc-800 pb-2">
                      <AtSign size={16} className="text-zinc-600 shrink-0" />
                      <span className="w-full text-sm text-zinc-400">
                        {profile?.username ? `@${profile.username}` : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Email</label>
                    <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                      <Mail size={16} className="text-zinc-600 shrink-0" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end mt-2">
                  <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className={cn(
                      "flex items-center gap-2 px-8 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl active:scale-95",
                      saveSuccess
                        ? "bg-emerald-500 text-black"
                        : "bg-white text-black hover:bg-zinc-200 hover:scale-105",
                      isSaving && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    {isSaving ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : saveSuccess ? (
                      <Check size={16} />
                    ) : (
                      <Save size={16} />
                    )}
                    {isSaving ? "Saving..." : saveSuccess ? "Saved!" : "Save"}
                  </button>
                </div>
              </div>

              {/* CHANGE PASSWORD */}
              {profile?.hasPassword && (
                <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                  <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                    <Lock size={18} className="text-zinc-400" />
                    <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Change Password</h2>
                  </div>

                  <div className="flex flex-col gap-5">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Current Password</label>
                      <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                        <Lock size={16} className="text-zinc-600 shrink-0" />
                        <input
                          type={showCurrentPw ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700"
                        />
                        <button onClick={() => setShowCurrentPw(!showCurrentPw)} className="text-zinc-600 hover:text-zinc-400 transition-colors shrink-0">
                          {showCurrentPw ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="flex flex-col gap-2">
                        <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">New Password</label>
                        <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                          <Lock size={16} className="text-zinc-600 shrink-0" />
                          <input
                            type={showNewPw ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700"
                          />
                          <button onClick={() => setShowNewPw(!showNewPw)} className="text-zinc-600 hover:text-zinc-400 transition-colors shrink-0">
                            {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 pl-1">Confirm New Password</label>
                        <div className="flex items-center gap-3 border-b border-zinc-800 pb-2 focus-within:border-zinc-500 transition-colors">
                          <Lock size={16} className="text-zinc-600 shrink-0" />
                          <input
                            type={showNewPw ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-700"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end mt-2">
                    <button
                      onClick={handleChangePassword}
                      disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}
                      className={cn(
                        "flex items-center gap-2 px-8 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl active:scale-95",
                        passwordSuccess
                          ? "bg-emerald-500 text-black"
                          : "bg-white text-black hover:bg-zinc-200 hover:scale-105",
                        (isChangingPassword || !currentPassword || !newPassword || !confirmPassword) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {isChangingPassword ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : passwordSuccess ? (
                        <Check size={16} />
                      ) : (
                        <CreditCard size={16} />
                      )}
                      {isChangingPassword ? "Updating..." : passwordSuccess ? "Updated!" : "Update Password"}
                    </button>
                  </div>
                </div>
              )}

              {/* CONNECTED ACCOUNTS */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <ShieldCheck size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Connected Accounts</h2>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-white/10">
                        <Globe size={16} className="text-white" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm text-zinc-200">Google</span>
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">OAuth Provider</span>
                      </div>
                    </div>
                    {profile?.providers.includes("google") ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono uppercase tracking-widest">Connected</span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-zinc-800 border border-white/5 text-zinc-500 text-[10px] font-mono uppercase tracking-widest">Not linked</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-emerald-500/10">
                        <KeyRound size={16} className="text-emerald-400" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm text-zinc-200">Email & Password</span>
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Credentials</span>
                      </div>
                    </div>
                    {profile?.hasPassword ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono uppercase tracking-widest">Active</span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-zinc-800 border border-white/5 text-zinc-500 text-[10px] font-mono uppercase tracking-widest">Not set</span>
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* KANAN: Financial + Account Details + Export (SPAN 5) */}
            <div className="lg:col-span-5 flex flex-col gap-8">

              {/* FINANCIAL OVERVIEW */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <DollarSign size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Financial Overview</h2>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="p-5 rounded-2xl bg-zinc-900/50 border border-white/5 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Wallet size={14} className="text-blue-400" />
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Total Balance</span>
                    </div>
                    <span className="text-xl font-bold text-white">{formatCurrency(profile?.totalBalance ?? 0)}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-zinc-900/50 border border-emerald-500/10 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <TrendingUp size={12} className="text-emerald-400" />
                        <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Income</span>
                      </div>
                      <span className="text-base font-bold text-emerald-400">{formatCurrency(profile?.monthlyIncome ?? 0)}</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-zinc-900/50 border border-red-500/10 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <TrendingDown size={12} className="text-red-400" />
                        <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Expense</span>
                      </div>
                      <span className="text-base font-bold text-red-400">{formatCurrency(profile?.monthlyExpense ?? 0)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ACCOUNT DETAILS */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <Calendar size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Account Details</h2>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Joined</span>
                    <span className="text-sm text-white">{formatDate(profile?.createdAt ?? "")}</span>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="flex items-center gap-2">
                      <ArrowRightLeft size={12} className="text-emerald-400" />
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Transactions</span>
                    </div>
                    <span className="text-sm text-white">{profile?._count.transactions ?? 0} records</span>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <div className="flex items-center gap-2">
                      <Wallet size={12} className="text-blue-400" />
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Wallets</span>
                    </div>
                    <span className="text-sm text-white">{profile?._count.wallets ?? 0} active</span>
                  </div>
                </div>
              </div>

              {/* EXPORT */}
              <div className="p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-xl flex flex-col gap-6">
                <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-2">
                  <Download size={18} className="text-zinc-400" />
                  <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Export Data</h2>
                </div>

                <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/50 border border-white/5">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-zinc-200">Export Transactions</span>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Download all data as CSV</span>
                  </div>
                  <button
                    onClick={handleExportCSV}
                    disabled={isExporting}
                    className="px-4 py-2 rounded-xl bg-zinc-800 border border-white/10 text-xs font-medium text-white hover:bg-zinc-700 hover:border-white/20 transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                    {isExporting ? "Exporting..." : "Export CSV"}
                  </button>
                </div>
              </div>

            </div>

          </div>

          {/* LOGOUT */}
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="md:hidden w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-red-500/10 text-red-500 hover:bg-red-500/20 hover:text-red-400 active:scale-[0.98] transition-all text-xs font-bold uppercase tracking-widest mt-2"
          >
            <LogOut size={16} /> Logout
          </button>

        </div>
      </main>

      {/* CROP MODAL */}
      <AnimatePresence>
        {cropModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#0a0a0a] border border-white/10 rounded-3xl w-full max-w-[440px] overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between p-6 pb-4 border-b border-white/5">
                <div className="flex items-center gap-3">
                  <Crop size={18} className="text-emerald-400" />
                  <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-200">Crop Photo</h3>
                </div>
                <button
                  onClick={() => setCropModalOpen(false)}
                  className="text-zinc-500 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="relative w-full aspect-square bg-black">
                {cropImageSrc && (
                  <Cropper
                    image={cropImageSrc}
                    crop={crop}
                    zoom={zoom}
                    aspect={1}
                    cropShape="round"
                    showGrid={false}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={onCropComplete}
                  />
                )}
              </div>

              <div className="p-6 flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Zoom</span>
                    <span className="text-[10px] font-mono text-zinc-400">{zoom.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.1}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-emerald-500"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setCropModalOpen(false)}
                    className="flex-1 px-5 py-3 rounded-xl bg-zinc-900 border border-white/10 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCropConfirm}
                    disabled={isCropping}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                      isCropping
                        ? "bg-emerald-500/50 text-black cursor-not-allowed"
                        : "bg-emerald-500 text-black hover:bg-emerald-400 hover:scale-[1.02] active:scale-95"
                    )}
                  >
                    {isCropping ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Check size={14} />
                        Apply
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
