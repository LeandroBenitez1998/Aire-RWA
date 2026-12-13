import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/demo-model";
import { cn } from "@/lib/utils";

export interface NavSection {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface AppSidebarProps {
  role: Role;
  onRoleChange: (role: Role) => void;
  sections: NavSection[];
  active: string;
  onSectionChange: (id: string) => void;
}

const ROLES: { id: Role; label: string }[] = [
  { id: "inquilino", label: "Inquilino" },
  { id: "inversor", label: "Inversor" },
];

// Left rail on desktop, top bar on mobile. Each role only sees its own sections.
export function AppSidebar({ role, onRoleChange, sections, active, onSectionChange }: AppSidebarProps) {
  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b bg-[#0b2547] p-4 text-white md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0 print:hidden">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Image src="/aire-mark.png" alt="" width={24} height={24} />
        Aire
      </Link>

      <div role="radiogroup" aria-label="Ver como" className="grid grid-cols-2 rounded-lg bg-white/10 p-1 text-sm">
        {ROLES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={role === id}
            onClick={() => onRoleChange(id)}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium transition-colors",
              role === id ? "bg-white text-[#0b2547]" : "text-white/75 hover:text-white",
            )}
          >
            {label}
          </button>
        ))}
      </div>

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

      <Link
        href="/"
        className="mt-auto hidden items-center gap-2 text-sm text-white/60 hover:text-white md:flex"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver al sitio
      </Link>
    </aside>
  );
}
