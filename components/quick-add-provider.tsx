'use client';

import React, { createContext, useCallback, useContext, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

import { TransactionModal } from "@/components/modals/transaction-modal";
import { WalletModal } from "@/components/modals/wallet-modal";

export const DATA_UPDATED_EVENT = "sakuin:data-updated";

interface QuickAddContextValue {
  openTransaction: () => void;
  openWallet: () => void;
}

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error("useQuickAdd must be used within QuickAddProvider");
  return ctx;
}

export function notifyDataUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DATA_UPDATED_EVENT));
  }
}

export function useDataUpdated(fn: () => void) {
  const ref = React.useRef(fn);
  React.useEffect(() => {
    ref.current = fn;
  }, [fn]);
  React.useEffect(() => {
    const handler = () => ref.current();
    window.addEventListener(DATA_UPDATED_EVENT, handler);
    return () => window.removeEventListener(DATA_UPDATED_EVENT, handler);
  }, []);
}

export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const [txOpen, setTxOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);

  const handleSaved = useCallback(() => {
    router.refresh();
    notifyDataUpdated();
  }, [router]);

  const openTransaction = useCallback(() => {
    setTxOpen(true);
  }, []);

  const openWallet = useCallback(() => {
    setWalletOpen(true);
  }, []);

  const value = { openTransaction, openWallet };

  return (
    <QuickAddContext.Provider value={value}>
      {children}

      {status === "authenticated" && (
        <>
          {/* ============================== */}
          {/* GLOBAL QUICK-ADD MODALS        */}
          {/* ============================== */}
          <TransactionModal isOpen={txOpen} onClose={() => setTxOpen(false)} onSaved={handleSaved} />
          <WalletModal isOpen={walletOpen} onClose={() => setWalletOpen(false)} onSaved={handleSaved} />
        </>
      )}
    </QuickAddContext.Provider>
  );
}
