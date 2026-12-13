"use client";

import { useState } from "react";
import { LogOut, Wallet } from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import { connectWallet } from "@/lib/lease-client";
import { friendlyError, shortAddress } from "@/lib/format";
import { useLocale } from "@/lib/locale";
import { clearConnectedAddress, useConnectedAddress } from "@/lib/wallet-session";

// Always-visible wallet access in the sidebar. Lace remembers the grant, so the panels that
// sign (invest, pay) connect without asking again.
export function WalletChip() {
  const address = useConnectedAddress();
  const locale = useLocale();
  const en = locale === "en";
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    try {
      await connectWallet();
    } catch (err) {
      toast.error(en ? "Could not connect Lace" : "No se pudo conectar con Lace", {
        description: friendlyError(err, locale),
        duration: 8000,
      });
    } finally {
      setBusy(false);
    }
  }

  if (address) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-white/10 px-3 py-2 text-xs">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-400" />
        <span className="sr-only">{en ? "Connected wallet:" : "Wallet conectada:"}</span>
        <span className="min-w-0 flex-1 truncate font-mono" title={address}>
          {shortAddress(address)}
        </span>
        <button
          type="button"
          onClick={() => {
            clearConnectedAddress();
            toast(en ? "Wallet disconnected" : "Wallet desconectada", {
              description: en
                ? "To switch accounts, select it in Lace and connect again."
                : "Para cambiar de cuenta, elegila en Lace y volvé a conectar.",
            });
          }}
          aria-label={en ? "Disconnect wallet" : "Desconectar wallet"}
          title={en ? "Disconnect wallet" : "Desconectar wallet"}
          className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-white/70 transition hover:bg-white/15 hover:text-white"
        >
          <LogOut className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void connect()}
      className="flex w-full items-center justify-center gap-2 rounded-md border border-white/30 px-3 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-60"
    >
      <Wallet className="size-4" aria-hidden="true" />
      {busy
        ? en
          ? "Confirm in Lace…"
          : "Confirmá en Lace…"
        : en
          ? "Connect Lace"
          : "Conectar Lace"}
    </button>
  );
}
