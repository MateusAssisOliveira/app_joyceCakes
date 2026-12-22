"use client";

import React from "react";
import { usePathname } from "next/navigation";

const pageConfig: Record<string, { title: string; description: string }> = {
  "/admin/dashboard": {
    title: "Dashboard",
    description: "Faturamento, lucro estimado, caixa, alertas de reposição e pedidos ativos.",
  },
  "/admin/orders/edit": {
    title: "Editando Pedido",
    description: "Ajuste itens, quantidades e dados do pedido.",
  },
  "/admin/orders": {
    title: "Vendas (PDV)",
    description: "Registre vendas e encomendas e acompanhe o status de cada pedido.",
  },
  "/admin/cash-flow": {
    title: "Financeiro",
    description: "Acompanhe o caixa do dia e o resultado financeiro (DRE) do período.",
  },
  "/admin/inventory": {
    title: "Estoque",
    description: "Controle insumos, movimentações e relatório de estoque em um só lugar.",
  },
  "/admin/products": {
    title: "Produtos",
    description: "Catálogo, análise de margens e simulador de preços.",
  },
  "/admin/recipes": {
    title: "Receitas",
    description: "Monte fichas técnicas base com cálculo automático de custo.",
  },
  "/admin/settings": {
    title: "Empresa & Equipe",
    description: "Gerencie sua confeitaria, unidades e permissões de acesso.",
  },
};

export default function DynamicHeader() {
  const pathname = usePathname();
  const currentPage = Object.keys(pageConfig).find((path) => pathname.startsWith(path));
  const config = currentPage ? pageConfig[currentPage] : null;

  if (!config) {
    return <div className="w-full h-full" />;
  }

  return (
    <div className="flex min-w-0 max-w-full flex-col items-center md:items-start justify-center text-center md:text-left">
      <h1 className="font-headline text-lg sm:text-2xl font-bold text-foreground truncate max-w-full">
        {config.title}
      </h1>
      <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 hidden md:block truncate max-w-full">
        {config.description}
      </p>
    </div>
  );
}
