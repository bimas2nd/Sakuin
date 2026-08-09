import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getLocalDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getLocalMonthKey(d: Date = new Date()): string {
  return getLocalDateKey(d).slice(0, 7);
}

export function getLocalWeekKey(d: Date = new Date()): string {
  const c = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  c.setDate(c.getDate() + 3 - (c.getDay() + 6) % 7);
  const week1 = new Date(c.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((c.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  return `${c.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export function safeTransactionDate(raw?: string | null): string {
  if (!raw) return getLocalDateKey();
  const d = new Date(raw);
  if (isNaN(d.getTime())) return getLocalDateKey();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxFuture = new Date(today);
  maxFuture.setDate(maxFuture.getDate() + 1);
  if (d.getTime() > maxFuture.getTime()) return getLocalDateKey();
  return getLocalDateKey(d);
}

// FIX SECURITY (SSRF): hanya izinkan URL gambar dari Supabase Storage sendiri.
// Semua upload (avatar & receipt) lewat supabaseAdmin, jadi URL harus berasal dari domain ini.
const ALLOWED_IMAGE_HOSTS: string[] | null = (() => {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  if (!raw) return null;
  try {
    return [new URL(raw).hostname, "supabase.co"];
  } catch {
    return null;
  }
})();

export function isAllowedImageUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (!ALLOWED_IMAGE_HOSTS) return false;
    return ALLOWED_IMAGE_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith("." + h));
  } catch {
    return false;
  }
}
