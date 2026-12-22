"use client";

import { ArrowDown, ArrowUp, Banknote, Scale } from "lucide-react";
import { KpiCard } from "@/components/design-system/kpi-card";

type CashFlowMetricsProps = {
  metrics: {
    initialBalance: number;
    totalIncome: number;
    totalExpenses: number;
    finalBalance: number;
  };
};

const formatCurrency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function CashFlowMetrics({ metrics }: CashFlowMetricsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        title="Saldo Inicial"
        value={formatCurrency(metrics.initialBalance)}
        description="Valor de abertura do caixa."
        icon={Banknote}
        tone="lilac"
      />
      <KpiCard
        title="Entradas Totais"
        value={formatCurrency(metrics.totalIncome)}
        description="Soma das entradas registradas."
        icon={ArrowUp}
        tone="success"
      />
      <KpiCard
        title="Saídas Totais"
        value={formatCurrency(metrics.totalExpenses)}
        description="Soma das saídas registradas."
        icon={ArrowDown}
        tone="rose"
      />
      <KpiCard
        title="Saldo Atual"
        value={formatCurrency(metrics.finalBalance)}
        description="Inicial + entradas − saídas."
        icon={Scale}
        tone="warning"
      />
    </div>
  );
}
