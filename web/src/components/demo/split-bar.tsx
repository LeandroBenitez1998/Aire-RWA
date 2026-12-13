"use client";

import { formatTusdm } from "@/lib/format";
import { splitPercent } from "@/lib/demo-model";
import { useLocale } from "@/lib/locale";

// One installment, two destinations. `pulse` replays the animation: it keys the
// bar, so each confirmed payment remounts it.
export function SplitBar({ rent, share, pulse }: { rent: bigint; share: bigint; pulse: number }) {
  const locale = useLocale();
  const en = locale === "en";
  const savings = splitPercent({ share, installment: rent + share });

  return (
    <div key={pulse} className="mt-6">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {en ? "How each payment splits" : "Así se reparte cada cuota"}
      </p>
      <div className="mt-2 flex h-3 overflow-hidden rounded-full">
        <div
          className="bg-[#0b2547] duration-700 animate-in slide-in-from-right-4 fade-in"
          style={{ width: `${100 - savings}%` }}
        />
        <div
          className="bg-[#8cbfe8] duration-700 animate-in slide-in-from-left-4 fade-in"
          style={{ width: `${savings}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between gap-3 text-xs">
        <span>
          <span className="font-medium">{formatTusdm(rent, locale)}</span>{" "}
          {en ? "rent → fund" : "alquiler → fondo"}
        </span>
        <span className="text-right">
          <span className="font-medium">{formatTusdm(share, locale)}</span>{" "}
          {en ? "savings → escrow" : "ahorro → escrow"}
        </span>
      </div>
      {pulse > 0 && (
        <div className="mt-1 flex justify-between text-xs font-semibold text-[#2f6aa8]">
          <span className="duration-1000 animate-out fade-out slide-out-to-left-8 fill-mode-forwards">
            +{formatTusdm(rent, locale)}
          </span>
          <span className="duration-1000 animate-out fade-out slide-out-to-right-8 fill-mode-forwards">
            +{formatTusdm(share, locale)}
          </span>
        </div>
      )}
    </div>
  );
}
