"use client";

import Image from "next/image";
import Link from "next/link";
import MagnetLines from "@/components/ui/magnet-lines";
import { LANDING_COPY } from "@/lib/landing-i18n";
import { useLocale, type Locale } from "@/lib/locale";

export function SiteFooter({ locale }: { locale?: Locale } = {}) {
  const storeLocale = useLocale();
  const activeLocale = locale ?? storeLocale;
  const f = LANDING_COPY[activeLocale].footer;
  return (
    <footer className="relative isolate overflow-hidden bg-[#0b2547] text-white">
      {/* .magnet-lines is position: relative + height: 100% in unlayered CSS, which
          beats Tailwind utilities; the absolute wrapper gives it a definite height. */}
      <div className="absolute inset-0 -z-10">
        <MagnetLines
          lineColor="#8cbfe8"
          accentColor="#ffffff"
          spacing={26}
          lineWidth={2}
          lineHeight={15}
          mode="orbit"
          shape="line"
          radius={160}
          fade={0.65}
          edgeFade={0.5}
          tiltX={55}
        />
      </div>
      <div className="pointer-events-none mx-auto flex min-h-[420px] max-w-6xl flex-col justify-between gap-12 px-6 py-12">
        <div className="flex flex-wrap justify-between gap-10">
          <Link
            href="/"
            className="pointer-events-auto flex h-fit w-fit items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <Image src="/aire-mark.png" alt="" width={28} height={28} />
            Aire
          </Link>
          <nav aria-label={f.navAriaLabel} className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {f.groups.map(({ title, links }) => (
              <div key={title}>
                <p className="text-sm font-medium">{title}</p>
                <ul className="mt-3 space-y-2 text-sm text-white/70">
                  {links.map(({ label, href }) => (
                    <li key={label}>
                      <a href={href} className="pointer-events-auto hover:text-white">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 text-sm text-white/70">
          <p>{f.tagline}</p>
          <p>© 2026 Aire</p>
        </div>
      </div>
    </footer>
  );
}
