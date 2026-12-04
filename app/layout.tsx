import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { GeistSerif } from "geist/font/serif/variable";
import "./globals.css";
import { SiteNav } from "@/components/layout/site-nav";
import { IliadProvider } from "@/lib/state/provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")),
  applicationName: "Iliad",
  title: { default: "Iliad — your AI travel concierge for South Africa", template: "%s · Iliad" },
  description: "Plan flights, stays and cars across South Africa in one conversation. Cape Town, Durban, Johannesburg, Kruger and the Garden Route.",
  openGraph: { title: "Iliad", siteName: "Iliad", description: "Your personal AI travel concierge for South Africa.", images: ["/images/capetown-hero.jpg"] },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className={`${inter.variable} ${GeistSerif.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <IliadProvider>
          <SiteNav />
          {children}
        </IliadProvider>
      </body>
    </html>
  );
}
