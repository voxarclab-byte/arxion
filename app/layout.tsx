import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import "./globals.css";

const sans = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Arxion", template: "%s · Arxion" },
  description: "What happened in AI today. Plain-language research from arXiv, with every source attached and no invented papers. A product of Polarify Consulting Inc.",
  applicationName: "Arxion",
  authors: [{ name: "Polarify Consulting Inc." }],
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Arxion" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#12110f" },
  ],
};

const themeScript = `(function(){try{var raw=localStorage.getItem("arxion.prefs.v1");var prefs=raw?JSON.parse(raw):null;var theme=prefs&&prefs.theme;var dark=theme==="dark"||((theme!=="light")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",dark);document.documentElement.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
      </head>
      <body className="min-h-full antialiased">
        <a href="#content" className="skip sr-only">
          Skip to content
        </a>
        <Suspense fallback={<div className="min-h-screen bg-paper" />}>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
