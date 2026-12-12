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
};

// ponytail: photos and descriptions are placeholders; swap the files in public/pilotos/ and these fields.
export const PILOTS: Pilot[] = [
  {
    id: "piloto-1",
    name: "Piloto 1",
    zone: "Zona oeste, GBA",
    description: "2 ambientes, 45 m², balcón",
    priceUsd: 60_000,
    photos: [{ src: "/pilotos/piloto-1.svg", title: "Living", alt: "Foto de ejemplo del living del Piloto 1", credit: "Foto de ejemplo" }],
    seed: parseSeed("0f30fb4a23ac38afa96fc76af0f5e52626bd993ee70dbc498a014868e9c24b61#1"),
  },
  {
    id: "piloto-2",
    name: "Piloto 2",
    zone: "Zona sur, CABA",
    description: "3 ambientes, 62 m², patio",
    priceUsd: 75_000,
    photos: [{ src: "/pilotos/piloto-2.svg", title: "Living", alt: "Foto de ejemplo del living del Piloto 2", credit: "Foto de ejemplo" }],
    seed: parseSeed("e661f17f5ec5b13aa6c6d0b236591a302679f2c7237d4be262690ecc2018cdd7#1"),
  },
];
