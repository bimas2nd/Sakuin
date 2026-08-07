import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import OpenAI from "openai";
import { ai, GROQ_VISION_MODEL, AI_IS_LOCAL, AI_PROVIDER_LABEL } from "@/lib/llm";
import { supabaseAdmin } from "@/lib/supabase";

const ollamaLocal = new OpenAI({
  baseURL: process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
  apiKey: "ollama",
});
const LOCAL_VISION_MODEL = process.env.OLLAMA_VISION_MODEL || "qwen2.5vl:7b";

function extractBalancedJson(text: string, startIdx: number): string | null {
  let depth = 0;
  let inString = false;
  let start = -1;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && start >= 0) return text.substring(start, i + 1);
    }
  }
  return null;
}

function extractReceiptJson(raw: string): any {
  let cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  try { return JSON.parse(cleaned); } catch {}

  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] !== "{") continue;
    const block = extractBalancedJson(cleaned, i);
    if (!block) continue;
    try { return JSON.parse(block); } catch {}
  }
  return null;
}

function normalizeReceipt(raw: any): any {
  const data = raw && typeof raw === "object" ? raw : {};
  const items = Array.isArray(data.items)
    ? data.items
      .filter((i: any) => i && typeof i === "object")
      .map((i: any) => ({
        name: String(i.name || i.item || i.title || "Item").trim(),
        price: Number(i.price ?? i.amount ?? 0) || 0
      }))
      .filter((i: any) => i.name !== "Item" && i.price > 0)
    : [];
  return {
    items,
    total: Number(data.total ?? data.amount ?? 0) || 0,
    date: String(data.date || ""),
    store: String(data.store || data.merchant || data.vendor || "")
  };
}

async function ensureBucket() {
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  const exists = buckets?.some((b) => b.name === "receipts");
  if (!exists) {
    await supabaseAdmin.storage.createBucket("receipts", { public: true });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Login dulu!" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ message: "Format file harus JPEG, PNG, WebP, atau GIF" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ message: "Max file size 5MB" }, { status: 400 });
    }

    await ensureBucket();

    const ext = file.name.split(".").pop() || "jpg";
    const filename = `receipts/${session.user.id}-${Date.now()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabaseAdmin.storage
      .from("receipts")
      .upload(filename, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json({ message: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = supabaseAdmin.storage
      .from("receipts")
      .getPublicUrl(filename);

    const imageUrl = urlData?.publicUrl;

    if (!imageUrl) {
      return NextResponse.json({ message: "Failed to get public URL" }, { status: 500 });
    }

    // Prepare base64 data URI for Ollama local fallback
    const base64 = buffer.toString("base64");
    const mimeType = file.type;
    const dataUri = `data:${mimeType};base64,${base64}`;

    let visionResponse;
    try {
      visionResponse = await ai.chat.completions.create({
        model: GROQ_VISION_MODEL,
        messages: [
          {
            role: "system",
            content: `Anda adalah asisten yang membaca struk belanja. Analisis gambar struk dan berikan informasi berikut dalam format JSON:
{
  "items": [
    { "name": "nama item", "price": 12345 }
  ],
  "total": 12345,
  "date": "YYYY-MM-DD jika terbaca",
  "store": "nama toko jika terbaca"
}

Hanya return JSON, tanpa teks lain. Jika tidak bisa membaca struk, return {"items":[],"total":0,"date":"","store":""}`
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Bacain struk ini" },
              { type: "image_url", image_url: { url: imageUrl } }
            ]
          }
        ],
        max_tokens: 1024,
      });
    } catch (cloudErr: any) {
      const cloudCode = cloudErr?.error?.code || cloudErr?.code || "";
      const cloudMsg = cloudErr?.message || "";
      if (cloudCode === "model_not_found" || cloudCode === "model_decommissioned" || cloudMsg.includes("model_not_found") || cloudMsg.includes("model_decommissioned")) {
        visionResponse = await ollamaLocal.chat.completions.create({
          model: LOCAL_VISION_MODEL,
          messages: [
            {
              role: "system",
              content: `Anda adalah asisten yang membaca struk belanja. Analisis gambar struk dan berikan informasi berikut dalam format JSON:
{
  "items": [
    { "name": "nama item", "price": 12345 }
  ],
  "total": 12345,
  "date": "YYYY-MM-DD jika terbaca",
  "store": "nama toko jika terbaca"
}

Hanya return JSON, tanpa teks lain. Jika tidak bisa membaca struk, return {"items":[],"total":0,"date":"","store":""}`
            },
            {
              role: "user",
              content: [
                { type: "text", text: "Bacain struk ini" },
                { type: "image_url", image_url: { url: dataUri } }
              ]
            }
          ],
          max_tokens: 1024,
        });
      } else {
        throw cloudErr;
      }
    }

    const rawText = visionResponse.choices[0]?.message?.content || "{}";
    let receiptData = normalizeReceipt(extractReceiptJson(rawText));

    if (receiptData.items.length === 0) {
      receiptData = normalizeReceipt(null);
    }

    return NextResponse.json({
      imageUrl,
      receipt: receiptData,
    });

  } catch (error: any) {
    console.error("Receipt OCR Error:", error);
    const status = error?.status || error?.error?.code || error?.code || 0;
    const msg = error?.message || "";

    if (status === 429) {
      return NextResponse.json({
        error: "Rate limit exceeded. The AI provider is currently busy. Please wait a moment and try again.",
      }, { status: 429 });
    }

    if (status === 400) {
      return NextResponse.json({
        error: "Bad request. The AI model could not process the prompt or image format.",
      }, { status: 400 });
    }

    if (msg.includes("401") || msg.includes("invalid api key") || msg.includes("Incorrect API key")) {
      return NextResponse.json({ message: "API key AI salah atau kadaluarsa. Cek variabel `AI_API_KEY` di .env.\nDaftar gratis di https://console.groq.com" }, { status: 401 });
    }
    if (msg.includes("ECONNREFUSED") || msg.includes("connect") || msg.includes("ENOTFOUND")) {
      return NextResponse.json({
        message: AI_IS_LOCAL
          ? "Ollama gak jalan. Jalankan: ollama serve"
          : `Gagal terhubung ke provider AI (${AI_PROVIDER_LABEL}). Cek koneksi internet & konfigurasi.`
      }, { status: 503 });
    }
    if (msg.includes("model") && (msg.includes("not found") || msg.includes("404"))) {
      return NextResponse.json({
        message: AI_IS_LOCAL
          ? `Model ${GROQ_VISION_MODEL} belum di-pull. Jalankan: ollama pull ${GROQ_VISION_MODEL}`
          : `Model "${GROQ_VISION_MODEL}" tidak tersedia di provider (${AI_PROVIDER_LABEL}). Cek variabel AI_VISION_MODEL.`
      }, { status: 404 });
    }
    if (msg.includes("429")) {
      return NextResponse.json({ message: "Rate limit provider AI kena. Tunggu sebentar lalu coba lagi." }, { status: 429 });
    }
    return NextResponse.json({ message: "Gagal baca struk." }, { status: 500 });
  }
}
