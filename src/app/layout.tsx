import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import "./printing.css";
import { cn } from "@/lib/utils";
import { activeThemeClass } from "@/lib/theme";
import { Toaster } from "@/components/ui/toaster";
import { PwaRegister } from "@/components/pwa/pwa-register";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-playfair",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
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
    icon: "/assets/brand/doce-caixa-symbol.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#C83E60",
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
          playfair.variable,
          inter.variable
        )}
      >
        {children}
        <Toaster />
        <PwaRegister />
      </body>
    </html>
  );
}
