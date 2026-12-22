
// LAYOUT RAIZ (LAYOUT RAIZ)
//
// Propósito:
// Este arquivo define o layout raiz da aplicação. É o componente mais fundamental
// que envolve todas as páginas.
//
// Responsabilidade:
// - Definir a estrutura básica do HTML (tag <html> e <body>).
// - Carregar fontes globais (neste caso, Lora e Inter).
// - Aplicar estilos globais ao `body`, incluindo a classe do tema principal.
// - Incluir o `Toaster`, componente responsável por exibir notificações (toasts)
//   em toda a aplicação.
// - Renderizar os `children`, que são as páginas ativas da aplicação.

import type { Metadata, Viewport } from "next";
import { Lora, Poppins } from "next/font/google";
import "./globals.css";
import "./printing.css";
import { cn } from "@/lib/utils";
import { activeThemeClass } from "@/lib/theme";
import { Toaster } from "@/components/ui/toaster";
import { PwaRegister } from "@/components/pwa/pwa-register";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-lora",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-poppins",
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
  themeColor: "#EC467D",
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
          "h-full bg-background text-foreground antialiased",
          activeThemeClass,
          lora.variable,
          poppins.variable
        )}
      >
        {children}
        <Toaster />
        <PwaRegister />
      </body>
    </html>
  );
}

