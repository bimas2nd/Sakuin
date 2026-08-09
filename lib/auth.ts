import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { rateLimit, cleanupExpiredBuckets } from "@/lib/rate-limit";

async function getLoginIp(): Promise<string> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    const realIp = h.get("x-real-ip");
    if (realIp) return realIp;
    return "unknown";
  } catch {
    return "unknown";
  }
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),

  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),

    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email or Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email/username and password are required.");
        }

        // FIX SECURITY: rate-limit brute-force login (per IP + per identifier)
        cleanupExpiredBuckets();
        const identifier = credentials.email.trim().toLowerCase();

        const ipLimit = await rateLimit(`login:ip:${await getLoginIp()}`, 20, 15 * 60 * 1000);
        if (!ipLimit.ok) {
          throw new Error("Terlalu banyak percobaan login. Coba lagi dalam beberapa menit.");
        }
        const idLimit = await rateLimit(`login:id:${identifier}`, 10, 15 * 60 * 1000);
        if (!idLimit.ok) {
          throw new Error("Terlalu banyak percobaan login untuk akun ini. Coba lagi nanti.");
        }

        const isEmail = identifier.includes("@");

        const user = await prisma.user.findUnique({
          where: isEmail
            ? { email: identifier }
            : { username: identifier },
        });

        if (!user || !user.password) {
          throw new Error("Account not found. Please sign up first.");
        }

        if (!user.emailVerified) {
          throw new Error("Account not verified yet. Please sign up again to get a new verification code.");
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        if (!isPasswordValid) {
          throw new Error("Incorrect password. Please try again.");
        }

        return user;
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;

        const dbUser = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { name: true, email: true, image: true, username: true },
        });

        if (dbUser) {
          session.user.name = dbUser.name ?? session.user.name;
          session.user.email = dbUser.email ?? session.user.email;
          session.user.image = dbUser.image ?? session.user.image;
          session.user.username = dbUser.username ?? undefined;
        }
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
