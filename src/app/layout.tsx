import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./printing.css";
import { cn } from "@/lib/utils";
import { activeThemeClass } from "@/lib/theme";
import { Toaster } from "@/components/ui/toaster";
import { PwaRegister } from "@/components/pwa/pwa-register";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fraunces",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Doce Caixa | Gestão para Confeitaria",
  description: "PDV, encomendas, estoque, receitas, caixa e DRE para confeitarias.",
  applicationName: "Doce Caixa",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Doce Caixa",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#B83B5E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="h-full">
      <head />
      <body
        className={cn(
          "h-full bg-background font-sans text-foreground antialiased",
          activeThemeClass,
          fraunces.variable,
          plusJakarta.variable
        )}
      >
        {children}
        <Toaster />
        <PwaRegister />
      </body>
    </html>
  );
}
