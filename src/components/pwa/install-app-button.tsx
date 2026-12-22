"use client";

import { useEffect, useState } from "react";
import { Download, PlusSquare, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type InstallAppButtonProps = {
  variant?: "header" | "sidebar" | "login";
};

export function InstallAppButton({ variant = "header" }: InstallAppButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled || (!deferredPrompt && !isIos)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      {variant === "header" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleInstallClick}
          className="h-10 gap-2 rounded-full border-border bg-card px-3.5 text-foreground shadow-sm hover:bg-accent shrink-0"
          title="Instalar Doce Caixa como app"
        >
          <Download className="h-4 w-4 text-primary" />
          <span className="hidden sm:inline text-xs font-medium">Instalar app</span>
        </Button>
      )}

      {variant === "sidebar" && (
        <Button
          type="button"
          variant="ghost"
          onClick={handleInstallClick}
          className="h-10 w-full justify-start rounded-full px-4 text-sm font-medium text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&_svg]:text-champagne"
        >
          <Download className="h-[18px] w-[18px]" />
          Instalar App
        </Button>
      )}

      {variant === "login" && (
        <Button
          type="button"
          variant="outline"
          onClick={handleInstallClick}
          className="w-full max-w-sm gap-2 bg-background/80"
        >
          <Download className="h-4 w-4 text-primary" />
          Instalar Doce Caixa no celular ou PC
        </Button>
      )}

      <Dialog open={showIosGuide} onOpenChange={setShowIosGuide}>
        <DialogContent className="w-[92vw] max-w-sm">
          <DialogHeader>
            <DialogTitle>Instalar no iPhone / iPad</DialogTitle>
            <DialogDescription>
              Use o Doce Caixa em tela cheia como aplicativo direto da sua tela inicial.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 py-2 text-sm">
            <li className="flex items-start gap-3 rounded-lg border p-3">
              <Share className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-lg border p-3">
              <PlusSquare className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>
                2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
              </span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
