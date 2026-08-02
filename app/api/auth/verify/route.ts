import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { email, otp } = await req.json();

    const verificationToken = await prisma.verificationToken.findFirst({
      where: { identifier: email, token: otp }
    });

    if (!verificationToken) {
      return NextResponse.json({ message: "Invalid verification code." }, { status: 400 });
    }

    if (verificationToken.expires < new Date()) {
      return NextResponse.json({ message: "Verification code has expired. Please register again." }, { status: 400 });
    }

    await prisma.user.update({
      where: { email },
      data: { emailVerified: new Date() }
    });

    await prisma.verificationToken.delete({
      where: { identifier_token: { identifier: email, token: otp } }
    });

    return NextResponse.json({ message: "Verification successful! Your account is now active." }, { status: 200 });

  } catch (error) {
    console.error("Verification error:", error);
    return NextResponse.json({ message: "Server error. Please try again later." }, { status: 500 });
  }
}