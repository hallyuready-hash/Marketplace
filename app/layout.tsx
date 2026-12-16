import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Hallyu Ready · La marketplace 100 % Hallyu",
    template: "%s · Hallyu Ready",
  },
  description:
    "La marketplace des fans de culture coréenne : photocards, albums, lightsticks, merch. Paiement bloqué jusqu'à la réception, échanges sécurisés, wishlist avec alertes.",
  openGraph: { locale: "fr_FR", siteName: "Hallyu Ready", type: "website" },
};

export const viewport: Viewport = { themeColor: "#111114" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
