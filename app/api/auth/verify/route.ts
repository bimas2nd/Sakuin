import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { rateLimit, getClientIp, cleanupExpiredBuckets } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    cleanupExpiredBuckets();

    const ip = getClientIp(req);
    const ipLimit = await rateLimit(`verify:ip:${ip}`, 60, 15 * 60 * 1000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan. Coba lagi dalam beberapa menit." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfter) } }
      );
    }

    const { email, otp } = await req.json();

    const emailKey = typeof email === "string" ? email.trim().toLowerCase() : "";
    const emailLimit = await rateLimit(`verify:email:${emailKey}`, 20, 15 * 60 * 1000);
    if (!emailLimit.ok) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan. Coba lagi dalam beberapa menit." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfter) } }
      );
    }

    const verificationToken = await prisma.verificationToken.findFirst({
      where: { identifier: emailKey, token: otp }
    });

    if (!verificationToken) {
      return NextResponse.json({ message: "Kode verifikasi salah. Periksa kembali kode dari email." }, { status: 400 });
    }

    if (verificationToken.expires < new Date()) {
      return NextResponse.json({ message: "Kode verifikasi kedaluwarsa. Silakan daftar ulang untuk mendapat kode baru." }, { status: 400 });
    }

    await prisma.user.update({
      where: { email: emailKey },
      data: { emailVerified: new Date() }
    });

    await prisma.verificationToken.delete({
      where: { identifier_token: { identifier: emailKey, token: otp } }
    });

    return NextResponse.json({ message: "Verification successful! Your account is now active." }, { status: 200 });

  } catch (error) {
    console.error("Verification error:", error);
    return NextResponse.json({ message: "Server error. Please try again later." }, { status: 500 });
  }
}