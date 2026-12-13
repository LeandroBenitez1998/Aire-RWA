"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Locale } from "@/lib/landing-i18n";
import { cn } from "@/lib/utils";

type LanguageOption = {
  code: Locale;
  label: string;
  shortLabel: string;
  flag: string;
};

const LANGUAGES: LanguageOption[] = [
  { code: "es", label: "Español", shortLabel: "ES", flag: "🇪🇸" },
  { code: "en", label: "English", shortLabel: "EN", flag: "🇺🇸" },
];

export type LanguageSelectorDropdownProps = {
  value?: Locale;
  onChange?: (locale: Locale) => void;
  variant?: "light" | "glass";
  align?: "left" | "right";
  className?: string;
};

export function LanguageSelectorDropdown({
  value,
  onChange,
  variant = "light",
  align = "left",
  className,
}: LanguageSelectorDropdownProps) {
  const [internal, setInternal] = useState<Locale>("es");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const current = value ?? internal;
  const selected = LANGUAGES.find((lang) => lang.code === current) ?? LANGUAGES[0];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function selectLanguage(code: Locale) {
    if (value === undefined) setInternal(code);
    onChange?.(code);
    setOpen(false);
  }

  return (
    <div className={cn("relative inline-block", className)} ref={dropdownRef}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={selected.code === "es" ? "Cambiar idioma" : "Change language"}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm font-medium backdrop-blur-md transition-all",
          variant === "glass"
            ? "border-white/30 bg-white/15 text-white hover:bg-white/25"
            : "border-gray-200 bg-white/60 text-gray-800 shadow-sm hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900/90 dark:text-neutral-200 dark:hover:bg-neutral-800",
        )}
      >
        <span aria-hidden="true">{selected.flag}</span>
        <span className="hidden sm:inline">{selected.label}</span>
        <span className="sm:hidden">{selected.shortLabel}</span>
        <ChevronDown
          className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={selected.code === "es" ? "Idioma" : "Language"}
          className={cn(
            "absolute z-50 mt-2 w-40 overflow-hidden rounded-xl border border-gray-200 bg-white/95 text-gray-800 shadow-lg backdrop-blur-xl animate-fade-in dark:border-neutral-700 dark:bg-neutral-900/95 dark:text-neutral-200",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {LANGUAGES.map((lang) => {
            const isSelected = selected.code === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => selectLanguage(lang.code)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                  isSelected
                    ? "font-semibold text-[#2f6aa8] dark:text-blue-400"
                    : "text-gray-800 hover:bg-gray-100 dark:text-neutral-200 dark:hover:bg-neutral-800",
                )}
              >
                <span aria-hidden="true">{lang.flag}</span>
                <span className="flex-1">{lang.label}</span>
                {isSelected && (
                  <Check className="h-4 w-4 text-[#2f6aa8] dark:text-blue-400" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { LanguageSelectorDropdown as Component };
