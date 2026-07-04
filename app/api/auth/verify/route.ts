import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { email, otp } = await req.json();

    const verificationToken = await prisma.verificationToken.findFirst({
      where: { identifier: email, token: otp }
    });

    if (!verificationToken) {
      return NextResponse.json({ message: "Kode OTP salah bos!" }, { status: 400 });
    }

    if (verificationToken.expires < new Date()) {
      return NextResponse.json({ message: "Kode OTP udah expired, coba daftar ulang." }, { status: 400 });
    }

    await prisma.user.update({
      where: { email },
      data: { emailVerified: new Date() }
    });

    await prisma.verificationToken.delete({
      where: { identifier_token: { identifier: email, token: otp } }
    });

    return NextResponse.json({ message: "Verifikasi sukses! Akun lu udah aktif." }, { status: 200 });

  } catch (error) {
    console.error("Error verifikasi:", error);
    return NextResponse.json({ message: "Server pusing, coba lagi nanti." }, { status: 500 });
  }
}