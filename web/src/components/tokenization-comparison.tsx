"use client";

import { Check, X } from "lucide-react";
import { LANDING_COPY } from "@/lib/landing-i18n";
import { useLocale, type Locale } from "@/lib/locale";

/** Compares fractionalized property tokenization against Aire's credit-flow model. */
export function TokenizationComparison({
  locale,
  hideHeader = false,
}: {
  locale?: Locale;
  hideHeader?: boolean;
} = {}) {
  const storeLocale = useLocale();
  const activeLocale = locale ?? storeLocale;
  const c = LANDING_COPY[activeLocale].comparison;

  return (
    <section
      id="casa-vs-credito"
      className={hideHeader ? "scroll-mt-24 bg-[#f3f8fd] py-16" : "scroll-mt-24 bg-[#f3f8fd] py-24"}
    >
      <div className="mx-auto max-w-6xl px-6">
        {!hideHeader && (
          <>
            <p className="text-sm font-medium tracking-wide text-[#2f6aa8] uppercase">
              {c.eyebrow}
            </p>
            <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-balance text-[#0b2547]">
              {c.title}
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">{c.lead}</p>
          </>
        )}

        {/* Desktop comparison table */}
        <div
          className={`${hideHeader ? "mt-0" : "mt-10"} hidden overflow-hidden rounded-3xl border bg-white shadow-xs md:block`}
        >
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">{c.caption}</caption>
            <thead>
              <tr className="border-b">
                <th
                  scope="col"
                  className="w-[22%] px-6 py-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  {c.dimensionHeader}
                </th>
                <th
                  scope="col"
                  className="w-[39%] px-6 py-4 text-sm font-semibold text-[#0b2547]"
                >
                  {c.houseHeader}
                </th>
                <th
                  scope="col"
                  className="w-[39%] bg-[#f3f8fd]/70 px-6 py-4 text-sm font-semibold text-[#0b2547]"
                >
                  <span className="inline-flex items-center gap-2">
                    <span>{c.creditHeader}</span>
                    <span className="rounded-full bg-[#2f6aa8] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                      {c.aireBadge}
                    </span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {c.rows.map((row) => (
                <tr key={row.dimension}>
                  <th
                    scope="row"
                    className="px-6 py-4 align-top font-medium text-[#0b2547]"
                  >
                    {row.dimension}
                  </th>
                  <td className="px-6 py-4 align-top text-muted-foreground">
                    {row.house}
                  </td>
                  <td className="bg-[#f3f8fd]/45 px-6 py-4 align-top text-[#0b2547]">
                    {row.credit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile stacked comparison */}
        <div className={`${hideHeader ? "mt-0" : "mt-8"} grid gap-4 md:hidden`}>
          {c.rows.map((row) => (
            <article key={row.dimension} className="rounded-2xl border bg-white p-5">
              <h3 className="font-medium text-[#0b2547]">{row.dimension}</h3>
              <div className="mt-3 space-y-3 text-sm">
                <div className="rounded-xl bg-muted/50 p-3.5">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {c.houseHeader}
                  </p>
                  <p className="mt-1 text-muted-foreground">{row.house}</p>
                </div>
                <div className="rounded-xl border-l-2 border-[#2f6aa8] bg-[#f3f8fd] p-3.5">
                  <p className="text-xs font-semibold tracking-wide text-[#2f6aa8] uppercase">
                    {c.mobileCreditLabel}
                  </p>
                  <p className="mt-1 text-[#0b2547]">{row.credit}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Pros vs. Contras */}
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {c.tradeoffs.map((column) => (
            <article
              key={column.id}
              className={`rounded-3xl border bg-white p-6 sm:p-8 ${
                column.highlighted
                  ? "border-[#2f6aa8]/35 ring-1 ring-[#2f6aa8]/15"
                  : ""
              }`}
            >
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  column.highlighted
                    ? "bg-[#2f6aa8]/10 text-[#2f6aa8]"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {column.badge}
              </span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#0b2547]">
                {column.title}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{column.subtitle}</p>

              <div className="mt-6 space-y-6">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-[#0e9f6e] uppercase">
                    {c.prosLabel}
                  </p>
                  <ul className="mt-3 space-y-2.5 text-sm text-[#0b2547]">
                    {column.pros.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-[#0e9f6e]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t pt-5">
                  <p className="text-xs font-semibold tracking-wide text-rose-700 uppercase">
                    {c.consLabel}
                  </p>
                  <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                    {column.cons.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <X
                          className="mt-0.5 size-4 shrink-0 text-rose-600"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-xs text-muted-foreground">{c.footnote}</p>
      </div>
    </section>
  );
}
