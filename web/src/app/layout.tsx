import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Aire · Alquiler con opción a compra",
  description: "Renta en dólares de casas que sus inquilinos compran. Fondo tokenizado sobre Cardano.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <GlassToaster
          title="Notificaciones"
          aria-label="Notificaciones"
          labels={{ less: "Mostrar menos", clear: "Limpiar" }}
        />
      </body>
    </html>
  );
}
