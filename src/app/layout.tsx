import type { Metadata, Viewport } from "next";
import "./globals.css";
import { appUrl } from "@/lib/security";
import { VITRINE } from "@/lib/base-path";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: {
    default: "New George's – Restaurant franco-portugais & karaoké à Aulnay-sous-Bois",
    template: "%s – New George's",
  },
  description:
    "Cuisine portugaise authentique, plats traditionnels et soirées karaoké à Aulnay-sous-Bois (93600). Réservez votre table en ligne.",
  openGraph: { type: "website", locale: "fr_FR", siteName: "New George's" },
  // La vitrine GitHub Pages est un aperçu : elle ne doit pas être indexée.
  robots: VITRINE ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
