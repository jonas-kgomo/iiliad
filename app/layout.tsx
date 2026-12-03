import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { SiteNav } from "@/components/layout/site-nav";
import { TravelloProvider } from "@/lib/state/provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "Travello — your AI travel concierge for South Africa", template: "%s · Travello" },
  description: "Plan flights, stays and cars across South Africa in one conversation. Cape Town, Durban, Johannesburg, Kruger and the Garden Route.",
  openGraph: { title: "Travello", description: "Your personal AI travel concierge for South Africa.", images: ["/images/capetown-hero.jpg"] },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <TravelloProvider>
          <SiteNav />
          {children}
        </TravelloProvider>
      </body>
    </html>
  );
}
