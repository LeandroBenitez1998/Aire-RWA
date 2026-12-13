"use client";

import { useEffect } from "react";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import { useLocale } from "@/lib/locale";

export function AppToaster() {
  const locale = useLocale();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <GlassToaster
      title={locale === "en" ? "Notifications" : "Notificaciones"}
      aria-label={locale === "en" ? "Notifications" : "Notificaciones"}
      labels={
        locale === "en"
          ? { less: "Show less", clear: "Clear" }
          : { less: "Mostrar menos", clear: "Limpiar" }
      }
    />
  );
}
