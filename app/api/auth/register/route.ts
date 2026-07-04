import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, confirmPassword } = body;

    if (!name) return NextResponse.json({ message: "Nama lu masih kosong bos!" }, { status: 400 });
    if (!email) return NextResponse.json({ message: "Email lu masih kosong bos!" }, { status: 400 });
    if (!password) return NextResponse.json({ message: "Password masih kosong bos!" }, { status: 400 });
    if (!confirmPassword) return NextResponse.json({ message: "Confirm Password masih kosong bos!" }, { status: 400 });
    
    if (password !== confirmPassword) {
      return NextResponse.json({ message: "Typo bos! Password atas bawah beda." }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser) {
      return NextResponse.json({ message: "Email ini udah ada di database!" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(new Date().getTime() + 15 * 60 * 1000);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      }
    });

    await prisma.verificationToken.create({
      data: { identifier: email, token: otp, expires }
    });

    const resendResponse = await resend.emails.send({
      from: "onboarding@resend.dev",
      to: email, 
      subject: "Kode Verifikasi Sakuin",
      html: `
        <div style="font-family: sans-serif; padding: 20px;">
          <h2>Halo ${name}, Selamat datang di Sakuin!</h2>
          <p>Ini kode rahasia OTP lu buat ngaktifin akun:</p>
          <h1 style="letter-spacing: 5px; color: #3b82f6;">${otp}</h1>
          <p>Kode ini cuma berlaku 15 menit ya. Jangan kasih tau siapapun!</p>
        </div>
      `
    });

    return NextResponse.json({ message: "Sukses! Cek email buat ambil kode OTP." }, { status: 201 });

  } catch (error) {
    console.error("ERROR SERVER BERAT:", error);
    return NextResponse.json({ message: "Server meledak, cek console VS Code." }, { status: 500 });
  }
}