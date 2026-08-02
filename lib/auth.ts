import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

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
        email: { label: "Email atau Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email/username dan password harus diisi.");
        }

        const identifier = credentials.email.trim().toLowerCase();
        const isEmail = identifier.includes("@");

        const user = await prisma.user.findUnique({
          where: isEmail
            ? { email: identifier }
            : { username: identifier },
        });

        if (!user || !user.password) {
          throw new Error("Akun tidak ditemukan. Silakan daftar terlebih dahulu.");
        }

        if (!user.emailVerified) {
          throw new Error("Akun belum aktif. Silakan daftar ulang untuk mendapatkan kode verifikasi baru.");
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        if (!isPasswordValid) {
          throw new Error("Password salah. Silakan coba lagi.");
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
