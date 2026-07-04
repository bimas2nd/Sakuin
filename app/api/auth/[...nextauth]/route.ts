import NextAuth, { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs"; // <-- WAJIB ADA BIAR BISA BUKA HASH PASSWORD

// =================================================================
// WAJIB DI-EXPORT BIAR API TRANSAKSI BISA BACA SESI AKUN YANG BEDA
// =================================================================
export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma), 
  
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      authorization: {
        params: {
          prompt: "select_account", // Maksa pop-up milih akun Google
        },
      },
    }),
    
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email dan password wajib diisi bos!");
        }

        // 1. Cari user di database
        const user = await prisma.user.findUnique({
          where: { email: credentials.email }
        });

        if (!user || !user.password) {
          throw new Error("Akun gak ketemu. Udah daftar belum? Atau lu daftarnya pake Google?");
        }

        // 2. Cek apakah akun udah terverifikasi OTP
        if (!user.emailVerified) {
          throw new Error("Akun belum aktif! Silakan daftar ulang buat dapet OTP baru.");
        }

        // 3. Cek kecocokan password pakai bcrypt
        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        if (!isPasswordValid) {
          throw new Error("Password lu salah bos!");
        }

        return user;
      }
    })
  ],
  pages: {
    signIn: '/login', 
  },
  session: {
    strategy: "jwt", 
  },
  // =================================================================
  // KUNCI ISOLASI DATA: Masukin ID unik database ke dalam sesi browser
  // =================================================================
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub; 
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };