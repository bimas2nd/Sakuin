'use client';

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Bikin dinamis arah animasinya, biar kerasa beda tiap page
  const yOffset = pathname === '/dashboard' ? -20 : 20;

  return (
    <motion.div
      key={pathname} // Key ini penting biar Next.js tau halamannya ganti
      initial={{ opacity: 0, y: yOffset, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="w-full h-full"
    >
      {children}
    </motion.div>
  );
}