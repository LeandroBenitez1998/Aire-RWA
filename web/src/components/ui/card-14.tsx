"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bath,
  BedDouble,
  Expand,
  MapPin,
  Sparkles,
  Zap,
} from "lucide-react";
import { useLocale, type Locale } from "@/lib/locale";
import { cn } from "@/lib/utils";

interface PerspectiveFlipCardProps {
  className?: string;
  front: React.ReactNode;
  back: React.ReactNode;
  h?: string;
  w?: string;
}

/**
 * 3D perspective flip card for property previews.
 * Keeps overflow unclipped on faces so Z-translation renders with depth.
 */
export function PerspectiveFlipCard({
  className,
  front,
  back,
  h = "h-[500px]",
  w = "w-full max-w-[360px]",
}: PerspectiveFlipCardProps) {
  return (
    <div className={cn("group/p-card [perspective:2000px]", h, w, className)}>
      <div
        className={cn(
          "relative h-full w-full rounded-2xl transition-all duration-700 [transform-style:preserve-3d]",
          "group-hover/p-card:[transform:rotateY(180deg)] group-focus-within/p-card:[transform:rotateY(180deg)]",
        )}
      >
        {/* Front Face: Property Overview */}
        <div className="absolute inset-0 size-full rounded-2xl border bg-card text-card-foreground shadow-sm [transform-style:preserve-3d] [backface-visibility:hidden]">
          <div className="size-full p-3 [transform-style:preserve-3d]">
            {front}
          </div>
        </div>

        {/* Back Face: Property Specs */}
        <div className="absolute inset-0 size-full rounded-2xl border bg-card text-card-foreground shadow-sm [transform-style:preserve-3d] [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <div className="flex size-full flex-col items-center justify-center p-8 text-center [transform-style:preserve-3d]">
            {back}
          </div>
        </div>
      </div>
    </div>
  );
}

type PilotCardCopy = {
  imageAlt: string;
  priceBadge: string;
  eyebrow: string;
  title: string;
  location: string;
  hoverHint: string;
  rooms: string;
  baths: string;
  area: string;
  highlightsTitle: string;
  highlightsBody: string;
  cta: string;
};

const PILOT_CARD_COPY: Record<Locale, PilotCardCopy> = {
  es: {
    imageAlt: "Living con sillón gris y ventanal al balcón con vista a la ciudad",
    priceBadge: "USD 60.000 · Preprod",
    eyebrow: "Piloto abierto para invertir",
    title: "Depto Piloto 1",
    location: "Caballito, Buenos Aires",
    hoverHint: "Pasa el cursor para ver detalles",
    rooms: "2 amb.",
    baths: "1 baño",
    area: "45 m²",
    highlightsTitle: "Renta en tUSDM en Cardano",
    highlightsBody:
      "2 ambientes, 45 m², balcón, terraza y cochera. Cada cuota destina 75% de renta al fondo y 25% a ahorro en escrow.",
    cta: "Invertir en este piloto",
  },
  en: {
    imageAlt: "Living room with grey sofa and balcony window overlooking the city",
    priceBadge: "USD 60,000 · Live",
    eyebrow: "Open pilot to invest",
    title: "Pilot Apt 1",
    location: "Caballito, Buenos Aires",
    hoverHint: "Hover to see details",
    rooms: "1 Bed",
    baths: "1 Bath",
    area: "45 m²",
    highlightsTitle: "tUSDM Rent on Cardano",
    highlightsBody:
      "1-bedroom, 45 m², balcony, rooftop terrace & garage. Each installment sends 75% rent to the fund and locks 25% in escrow.",
    cta: "Invest in this pilot",
  },
};

function PilotFront({ copy }: { copy: PilotCardCopy }) {
  return (
    <div className="flex size-full flex-col [transform-style:preserve-3d]">
      {/* Image Section (Z: 50px) */}
      <div className="relative h-64 w-full [transform-style:preserve-3d] [transform:translateZ(50px)]">
        <div className="absolute inset-0 overflow-hidden rounded-xl border border-border/50 bg-muted">
          <Image
            src="/pilotos/piloto-1/1.jpg"
            alt={copy.imageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 360px"
            className="object-cover transition duration-700 group-hover/p-card:scale-110"
          />
        </div>

        {/* Floating Price/Status Badge (Z: 80px) */}
        <div className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-full border border-border bg-background/95 px-3 py-1.5 text-[11px] font-semibold tracking-tight text-foreground shadow-lg backdrop-blur-md [transform:translateZ(80px)]">
          <Sparkles className="size-3.5 text-[#2f6aa8]" aria-hidden="true" />
          <span>{copy.priceBadge}</span>
        </div>
      </div>

      {/* Content Section (Z: 60px) */}
      <div className="flex flex-grow flex-col justify-between p-6 py-8 [transform-style:preserve-3d]">
        <div className="space-y-2 [transform-style:preserve-3d] [transform:translateZ(60px)]">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#2f6aa8]">
            <Sparkles className="size-4" aria-hidden="true" />
            <span>{copy.eyebrow}</span>
          </div>
          <h3 className="text-2xl leading-tight font-bold tracking-tight text-foreground transition duration-300 group-hover/p-card:text-[#2f6aa8]">
            {copy.title}
          </h3>
          <p className="mt-2 flex items-center gap-1.5 text-[15px] leading-none font-medium text-muted-foreground">
            <MapPin className="size-4 text-[#2f6aa8]" aria-hidden="true" />
            {copy.location}
          </p>
        </div>

        <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-muted-foreground [transform:translateZ(40px)]">
          <span className="transition-all group-hover/p-card:translate-x-1 group-hover/p-card:text-[#2f6aa8]">
            {copy.hoverHint}
          </span>
          <ArrowRight className="size-4 group-hover/p-card:text-[#2f6aa8]" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

function PilotBack({ copy }: { copy: PilotCardCopy }) {
  return (
    <div className="flex size-full flex-col items-center justify-center [transform-style:preserve-3d]">
      {/* Feature Icons (Z: 130px-160px) */}
      <div className="mb-10 flex w-full justify-center gap-4 [transform-style:preserve-3d]">
        <div className="flex min-w-[84px] flex-col items-center gap-2 rounded-2xl border border-border/50 bg-muted/80 p-4 [transform-style:preserve-3d] [transform:translateZ(130px)]">
          <div className="rounded-xl border border-border bg-card p-2 text-[#2f6aa8] shadow-sm [transform:translateZ(20px)]">
            <BedDouble className="size-6" aria-hidden="true" />
          </div>
          <p className="text-[11px] font-bold tracking-tight [transform:translateZ(10px)]">
            {copy.rooms}
          </p>
        </div>
        <div className="flex min-w-[84px] flex-col items-center gap-2 rounded-2xl border border-border/50 bg-muted/80 p-4 [transform-style:preserve-3d] [transform:translateZ(160px)]">
          <div className="rounded-xl border border-border bg-card p-2 text-[#2f6aa8] shadow-sm [transform:translateZ(25px)]">
            <Bath className="size-6" aria-hidden="true" />
          </div>
          <p className="text-[11px] font-bold tracking-tight [transform:translateZ(10px)]">
            {copy.baths}
          </p>
        </div>
        <div className="flex min-w-[84px] flex-col items-center gap-2 rounded-2xl border border-border/50 bg-muted/80 p-4 [transform-style:preserve-3d] [transform:translateZ(130px)]">
          <div className="rounded-xl border border-border bg-card p-2 text-[#2f6aa8] shadow-sm [transform:translateZ(20px)]">
            <Expand className="size-6" aria-hidden="true" />
          </div>
          <p className="text-[11px] font-bold tracking-tight [transform:translateZ(10px)]">
            {copy.area}
          </p>
        </div>
      </div>

      {/* Description (Z: 80px) */}
      <div className="space-y-3 px-4 [transform-style:preserve-3d]">
        <h3 className="text-xl font-bold tracking-tight text-foreground [transform:translateZ(80px)]">
          {copy.highlightsTitle}
        </h3>
        <p className="mx-auto max-w-[280px] text-[13px] leading-relaxed font-medium text-muted-foreground [transform:translateZ(40px)]">
          {copy.highlightsBody}
        </p>
      </div>

      {/* Action (Z: 100px) */}
      <div className="mt-8 w-full px-4 [transform-style:preserve-3d]">
        <Link
          href="/demo"
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#0b2547] text-xs font-bold tracking-wider text-white shadow-[0_15px_30px_-5px_rgba(0,0,0,0.3)] transition-all hover:scale-[1.03] hover:bg-[#0b2547]/90 active:scale-95 [transform:translateZ(100px)]"
        >
          <Zap className="mr-2 size-3.5 fill-current" aria-hidden="true" />
          {copy.cta}
        </Link>
      </div>
    </div>
  );
}

/** Investable pilot property card (`Depto Piloto 1`) adapted to Aire's Cardano preprod demo. */
export function PilotPropertyCard({ className }: { className?: string }) {
  const locale = useLocale();
  const copy = PILOT_CARD_COPY[locale];

  return (
    <PerspectiveFlipCard
      className={className}
      front={<PilotFront copy={copy} />}
      back={<PilotBack copy={copy} />}
    />
  );
}

export default PilotPropertyCard;
