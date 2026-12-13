import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/demo-model";
import { cn } from "@/lib/utils";
import { WalletChip } from "@/components/demo/wallet-chip";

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
  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b bg-[#0b2547] p-4 text-white md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0 print:hidden">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Image src="/aire-mark.png" alt="" width={24} height={24} />
        Aire
      </Link>

      <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto md:flex-col">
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

      <div className="md:mt-auto">
        <WalletChip />
      </div>

      <Link
        href={role === "inversor" ? "/inquilino" : "/demo"}
        className="rounded-md px-3 py-2 text-xs text-white/70 underline-offset-4 hover:text-white hover:underline"
      >
        {role === "inversor" ? "¿Sos inquilino? Entrá a tu contrato" : "¿Sos inversor? Mirá las propiedades"}
      </Link>

      <Link
        href="/"
        className="hidden items-center gap-2 text-sm text-white/60 hover:text-white md:flex"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver al sitio
      </Link>
    </aside>
  );
}
