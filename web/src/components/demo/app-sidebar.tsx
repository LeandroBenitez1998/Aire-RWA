"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/demo-model";
import { setLocale, useLocale } from "@/lib/locale";
import { cn } from "@/lib/utils";
import { WalletChip } from "@/components/demo/wallet-chip";
import { LanguageSelectorDropdown } from "@/components/ui/language-selector-dropdown";

export interface NavSection {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface AppSidebarProps {
  role: Role;
  sections: NavSection[];
  active: string;
  onSectionChange: (id: string) => void;
}

// Left rail on desktop, top bar on mobile. Investors and tenants each see only their own sections.
export function AppSidebar({ role, sections, active, onSectionChange }: AppSidebarProps) {
  const locale = useLocale();
  const en = locale === "en";

  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b bg-[#0b2547] p-4 text-white md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0 print:hidden">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Image src="/aire-mark.png" alt="" width={24} height={24} />
        Aire
      </Link>

      <nav aria-label={en ? "Sections" : "Secciones"} className="flex gap-1 overflow-x-auto md:flex-col">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={active === id ? "page" : undefined}
            onClick={() => onSectionChange(id)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
              active === id ? "bg-white/15 font-medium" : "text-white/75 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      <div className="space-y-2 md:mt-auto">
        <LanguageSelectorDropdown
          value={locale}
          onChange={setLocale}
          variant="glass"
          align="left"
        />
        <WalletChip />
      </div>

      <Link
        href={role === "inversor" ? "/inquilino" : "/demo"}
        className="rounded-md px-3 py-2 text-xs text-white/70 underline-offset-4 hover:text-white hover:underline"
      >
        {role === "inversor"
          ? en
            ? "Are you a tenant? Open your lease"
            : "¿Sos inquilino? Entrá a tu contrato"
          : en
            ? "Are you an investor? Browse properties"
            : "¿Sos inversor? Mirá las propiedades"}
      </Link>

      <Link
        href="/"
        className="hidden items-center gap-2 text-sm text-white/60 hover:text-white md:flex"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {en ? "Back to site" : "Volver al sitio"}
      </Link>
    </aside>
  );
}
