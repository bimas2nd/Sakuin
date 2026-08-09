import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL?.trim() || "";
const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || "";

if (!url || !token) {
  console.log("Rate-limit store : IN-MEMORY (fallback)");
  console.log("UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN belum di-set di .env.");
  console.log("Isi kedua nilai itu lalu jalankan ulang.");
  process.exit(1);
}

console.log(`Rate-limit store : Upstash Redis (${url})`);

const redis = new Redis({ url, token });

try {
  const pong = await redis.ping();
  if (pong === "PONG") {
    console.log("Koneksi         : OK");
    console.log("Rate-limit aktif via Upstash Redis.");
    process.exit(0);
  }
  console.log(`Koneksi         : GAGAL (ping = ${String(pong)})`);
  process.exit(1);
} catch (err) {
  console.log("Koneksi         : GAGAL");
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
