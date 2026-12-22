import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Doce Caixa — Gestão para Confeitaria",
    short_name: "Doce Caixa",
    description: "PDV, encomendas, estoque, receitas, caixa e DRE para confeitarias.",
    start_url: "/admin/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F8F5F0",
    theme_color: "#B83B5E",
    lang: "pt-BR",
    categories: ["business", "finance", "food"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Nova Venda (PDV)",
        short_name: "Vender",
        url: "/admin/orders?mode=pos",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Caixa & DRE",
        short_name: "Financeiro",
        url: "/admin/cash-flow",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Estoque",
        short_name: "Estoque",
        url: "/admin/inventory",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
