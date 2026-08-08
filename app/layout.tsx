import { Inter } from 'next/font/google';
import './globals.css';
import AuthProvider from "@/components/AuthProvider"; // <-- 1. IMPORT PROVIDER-NYA DI SINI
import { QuickAddProvider } from "@/components/quick-add-provider";

// Memuat font Inter
const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'SAKUIN | Financial Intelligence',
  description: 'Smart financial tracking for Gen Z',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-black text-white antialiased`}>
        {/* 2. BUNGKUS CHILDREN PAKAI AUTHPROVIDER */}
        <AuthProvider>
          <QuickAddProvider>
            {children}
          </QuickAddProvider>
        </AuthProvider>
      </body>
    </html>
  );
}