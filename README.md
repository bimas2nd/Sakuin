# Sakuin — Financial Intelligence

Aplikasi pencatat keuangan pribadi: dompet, transaksi, laporan, kategori, dan fitur AI (chat asisten + scan struk).

## Tech Stack

- **Next.js 15 (App Router)** + TypeScript
- **Prisma** + **Supabase Postgres**
- **NextAuth v4** (Credentials + Google OAuth, JWT session)
- **Supabase Storage** untuk avatar & upload struk
- **OpenAI SDK** (provider: OpenAI / Groq / Custom / Ollama)

## Setup Lokal

1. Salin `.env` (sudah tersedia) lalu jalankan:

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

2. Buka [http://localhost:3000](http://localhost:3000).

> Route demo data (`/api/seed` & `/api/seed-demo`) otomatis mati (404) di production.

## Deploy ke Vercel

1. **Push repo** ke GitHub, lalu import ke Vercel.
2. **Set Environment Variables** di Vercel (Project → Settings → Environment Variables):

   **Wajib:**
   - `DATABASE_URL` — Supabase Postgres connection string
   - `NEXTAUTH_SECRET` — generate baru: `openssl rand -base64 32`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` — jangan pernah ekspos ke client

   **Auth (Google OAuth):**
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - Di [Google Cloud Console](https://console.cloud.google.com) → Credentials → OAuth Client: tambah **Authorized redirect URI**:
     `https://<domain-kamu>/api/auth/callback/google`

   **Email (verifikasi OTP):**
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`

   **AI (opsional):**
   - `AI_PROVIDER` (`openai` | `groq` | `custom` | `ollama`)
   - `AI_API_KEY` (key provider AI yang dipilih)
   - `AI_CHAT_MODEL`, `AI_VISION_MODEL`

   **Rate-limit (disarankan untuk open public):**
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
   - Buat akun gratis di [upstash.com](https://upstash.com) (free tier ~10k request/hari), lalu buat database Redis dan salin 2 nilai REST tersebut. Tanpa variabel ini, rate-limit tetap jalan tapi pakai memori in-memory per-instance (tidak shared lintas fungsi serverless).

   > **Jangan set `NEXTAUTH_URL`** — next-auth auto-derive dari domain. Kalau perlu eksplisit, isi `https://<domain-kamu>` (bukan localhost).

3. **Database:** pastikan schema sudah tersinkron. Jalankan sekali dari lokal:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. **Supabase Storage:** pastikan bucket ada (route API auto-create `receipts` & `avatars` saat upload pertama).

5. Deploy. (Next.js 16 tidak menjalankan ESLint saat build, jadi warning lint tidak membuat build gagal.)
