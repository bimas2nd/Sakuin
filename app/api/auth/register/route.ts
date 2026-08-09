import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import nodemailer from "nodemailer";
import { rateLimit, getClientIp, cleanupExpiredBuckets } from "@/lib/rate-limit";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export async function POST(req: Request) {
  try {
    cleanupExpiredBuckets();

    const rl = await rateLimit(`register:${getClientIp(req)}`, 10, 60 * 1000);
    if (!rl.ok) {
      return NextResponse.json(
        { message: `Terlalu banyak percobaan. Coba lagi dalam ${rl.retryAfter} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
      );
    }

    const body = await req.json();
    const { name, username, email, password, confirmPassword } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ message: "Name is required." }, { status: 400 });
    }
    if (!username || !username.trim()) {
      return NextResponse.json({ message: "Username is required." }, { status: 400 });
    }
    if (!email || !email.trim()) {
      return NextResponse.json({ message: "Email is required." }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ message: "Password is required." }, { status: 400 });
    }
    if (!confirmPassword) {
      return NextResponse.json({ message: "Please confirm your password." }, { status: 400 });
    }

    if (!USERNAME_REGEX.test(username)) {
      return NextResponse.json(
        { message: "Username can only contain letters, numbers, and underscores (3-20 characters)." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json({ message: "Password must be at least 8 characters." }, { status: 400 });
    }

    if (password !== confirmPassword) {
      return NextResponse.json({ message: "Passwords do not match." }, { status: 400 });
    }

    // FIX SECURITY: cegah email bombing — maks 3x daftar per email per jam
    const emailKey = email.trim().toLowerCase();
    const emailRl = await rateLimit(`register:email:${emailKey}`, 5, 60 * 60 * 1000);
    if (!emailRl.ok) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan untuk email ini. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(emailRl.retryAfter) } }
      );
    }

    const existingUsername = await prisma.user.findUnique({
      where: { username },
    });
    if (existingUsername) {
      return NextResponse.json({ message: "Username is already taken." }, { status: 409 });
    }

    const existingEmail = await prisma.user.findUnique({
      where: { email: emailKey },
      select: { id: true, emailVerified: true },
    });
    if (existingEmail && existingEmail.emailVerified) {
      return NextResponse.json({ message: "Email is already registered." }, { status: 409 });
    }
    if (existingEmail) {
      // Akun lama belum terverifikasi (kode expired / verifikasi gagal) —
      // bersihkan lalu izinkan daftar ulang supaya tidak stuck selamanya.
      await prisma.verificationToken.deleteMany({
        where: { identifier: emailKey },
      });
      await prisma.user.delete({ where: { id: existingEmail.id } });
    }

    // FIX SECURITY: bersihkan akun tak terverifikasi yang dibuat >24 jam lalu
    const staleCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const staleUsers = await prisma.user.findMany({
      where: {
        emailVerified: null,
        createdAt: { lt: staleCutoff },
      },
      select: { id: true, email: true },
    });
    if (staleUsers.length > 0) {
      const staleEmails = staleUsers
        .map((u) => u.email)
        .filter((e): e is string => Boolean(e));
      if (staleEmails.length > 0) {
        await prisma.verificationToken.deleteMany({
          where: { identifier: { in: staleEmails } },
        });
      }
      await prisma.user.deleteMany({ where: { id: { in: staleUsers.map((u) => u.id) } } });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(new Date().getTime() + 15 * 60 * 1000);

    await prisma.user.create({
      data: {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: emailKey,
        password: hashedPassword,
      },
    });

    await prisma.verificationToken.create({
      data: { identifier: emailKey, token: otp, expires },
    });

    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: email,
      subject: "Your Sakuin Verification Code",
      html: `
        <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0; padding:0; background-color:#09090b;">
          <tr>
            <td align="center" style="padding:60px 24px;">
              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:480px; background-color:#0a0a0a; border:1px solid rgba(255,255,255,0.06);">

                <!-- LOGO -->
                <tr>
                  <td style="padding:48px 48px 0; text-align:center;">
                    <table cellpadding="0" cellspacing="0" border="0" align="center">
                      <tr>
                        <td style="width:36px; height:36px; background-color:#10b981; text-align:center; vertical-align:middle;">
                          <span style="font-family:Georgia,'Times New Roman',serif; color:#000000; font-size:16px; font-weight:bold; line-height:36px;">S</span>
                        </td>
                      </tr>
                    </table>
                    <p style="font-family:Georgia,'Times New Roman',serif; color:#ffffff; font-size:13px; letter-spacing:6px; margin:20px 0 0; text-transform:uppercase; font-weight:normal;">Sakuin</p>
                  </td>
                </tr>

                <!-- DIVIDER -->
                <tr>
                  <td style="padding:32px 48px 0;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td style="border-top:1px solid rgba(255,255,255,0.06); font-size:0; line-height:0;">&nbsp;</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- GREETING -->
                <tr>
                  <td style="padding:40px 48px 0;">
                    <p style="font-family:Georgia,'Times New Roman',serif; font-size:22px; color:#ffffff; margin:0; line-height:1.4; font-weight:normal;">
                      Hello, ${name}.
                    </p>
                    <p style="font-family:Arial,Helvetica,sans-serif; font-size:13px; color:#71717a; margin:16px 0 0; line-height:1.8;">
                      You've just created an account with Sakuin. Use the verification code below to complete your registration.
                    </p>
                  </td>
                </tr>

                <!-- OTP BOX -->
                <tr>
                  <td style="padding:36px 48px 0;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06);">
                      <tr>
                        <td style="padding:28px 32px; text-align:center;">
                          <p style="font-family:Arial,Helvetica,sans-serif; font-size:9px; color:#52525b; margin:0 0 16px; text-transform:uppercase; letter-spacing:3px;">Verification Code</p>
                          <table cellpadding="0" cellspacing="0" border="0" align="center">
                            <tr>
                              ${otp.split("").map((digit: string, i: number) => `
                              <td style="width:48px; height:56px; background-color:#10b981; text-align:center; vertical-align:middle;${i < 5 ? ' border-right:2px solid #0a0a0a;' : ''}">
                                <span style="font-family:'Courier New',Courier,monospace; font-size:24px; font-weight:bold; color:#000000; letter-spacing:0;">${digit}</span>
                              </td>
                              `).join("")}
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- WARNING TEXT -->
                <tr>
                  <td style="padding:24px 48px 0;">
                    <p style="font-family:Arial,Helvetica,sans-serif; font-size:12px; color:#3f3f46; margin:0; line-height:1.8;">
                      This code is valid for <span style="color:#71717a;">15 minutes</span>. Don't share it with anyone. If you didn't sign up, you can safely ignore this email.
                    </p>
                  </td>
                </tr>

                <!-- DIVIDER -->
                <tr>
                  <td style="padding:36px 48px 0;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td style="border-top:1px solid rgba(255,255,255,0.06); font-size:0; line-height:0;">&nbsp;</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- FOOTER -->
                <tr>
                  <td style="padding:28px 48px 48px; text-align:center;">
                    <p style="font-family:Arial,Helvetica,sans-serif; font-size:11px; color:#27272a; margin:0; line-height:1.8; letter-spacing:0.5px;">
                      &copy; ${new Date().getFullYear()} Sakuin Financial System
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      `,
    });

    return NextResponse.json({ message: "Registration successful! Please check your email for the verification code." }, { status: 201 });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { message: "Server error. Please try again later." },
      { status: 500 }
    );
  }
}
