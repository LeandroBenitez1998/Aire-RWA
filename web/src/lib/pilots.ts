import { parseSeed, type SeedUtxo } from "aire-off-chain";
import type { DeckPhoto } from "@/components/ui/liquid-glass-helix-carousel";

export type Pilot = {
  id: string;
  name: string;
  zone: string;
  description: string;
  /** Reference sale price in USD (example figure until the real pilots are loaded). */
  priceUsd: number;
  /** First photo is the card cover; all of them feed the gallery. */
  photos: DeckPhoto[];
  /** Lease opened on preprod with the Aire fund as treasury (docs/preprod.md). */
  seed: SeedUtxo;
  /** Complete tx once the tenant reached the target and got the keys. */
  completedTx?: string;
};

// ponytail: photos and descriptions are placeholders; swap the files in public/pilotos/ and these fields.
export const PILOTS: Pilot[] = [
  {
    id: "piloto-1",
    name: "Piloto 1",
    zone: "Zona oeste, GBA",
    description: "2 ambientes, 45 m², balcón, terraza y cochera",
    priceUsd: 60_000,
    photos: [
      { src: "/pilotos/piloto-1/1.jpg", title: "Living con balcón", alt: "Living con sillón gris y ventanal al balcón con vista a la ciudad" },
      { src: "/pilotos/piloto-1/2.jpg", title: "Baño", alt: "Baño con ducha de vidrio, vanitory de madera y espejo iluminado" },
      { src: "/pilotos/piloto-1/3.jpg", title: "Terraza", alt: "Terraza del edificio al atardecer con vista a la ciudad" },
      { src: "/pilotos/piloto-1/4.jpg", title: "Cochera", alt: "Cochera subterránea con lugares demarcados en amarillo" },
    ],
    seed: parseSeed("aed89c7fe9d6545de8a2a912b1103e2683d3e48e514e6b4e4f72c966655fac0e#3"),
  },
  {
    id: "piloto-2",
    name: "Piloto 2",
    zone: "Zona sur, CABA",
    description: "3 ambientes, 62 m², balcón con vista",
    priceUsd: 75_000,
    photos: [
      { src: "/pilotos/piloto-2/1.jpg", title: "Living", alt: "Living con ventanal de piso a techo y vista a la ciudad al atardecer" },
      { src: "/pilotos/piloto-2/2.jpg", title: "Balcón", alt: "Balcón con sillones de mimbre blancos y vista a torres de la ciudad" },
      { src: "/pilotos/piloto-2/3.jpg", title: "Baño", alt: "Baño con ducha de vidrio, vanitory blanco y espejo iluminado" },
    ],
    seed: parseSeed("b5cdb7c154236e6bab7480fdd44141ffce63a016a13a766c3583550cf91da6ea#1"),
    completedTx: "097f0a8cff182b98a2cff857a2663f880dd7fc01c1e870ce52f82a80f5d90a37",
  },
];
