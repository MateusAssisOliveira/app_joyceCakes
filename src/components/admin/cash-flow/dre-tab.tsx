'use client';

import { useMemo, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Info, Loader, TrendingDown, TrendingUp, DollarSign, Percent } from 'lucide-react';
import type { DateLike, FinancialMovement, Order } from '@/types';

type PeriodKey = 'today' | '7d' | 'month' | '30d' | 'all';

type DreTabProps = {
  orders: Order[];
  movements: FinancialMovement[];
  isLoading?: boolean;
};

const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: 'Hoje',
  '7d': 'Últimos 7 dias',
  month: 'Este mês',
  '30d': 'Últimos 30 dias',
  all: 'Todo o período',
};

const EXCLUDED_OPERATING_EXPENSE_CATEGORIES = new Set([
  'Estorno de Venda',
  'Custo de Produto Vendido',
  'Compra de Insumos',
]);

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatPercent(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function parseDateLike(value?: DateLike | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    const parsed = value.toDate();
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function getPeriodStart(period: PeriodKey): Date | null {
  if (period === 'all') return null;
  const now = new Date();
  if (period === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  }
  if (period === '7d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  if (period === '30d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  // month
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

export function DreTab({ orders, movements, isLoading }: DreTabProps) {
  const [period, setPeriod] = useState<PeriodKey>('month');

  const summary = useMemo(() => {
    const start = getPeriodStart(period);

    const isInPeriod = (dateValue?: DateLike | null) => {
      if (!start) return true;
      const parsed = parseDateLike(dateValue);
      if (!parsed) return false;
      return parsed >= start;
    };

    const activeOrders = orders.filter(
      (order) => order.status !== 'Cancelado' && isInPeriod(order.createdAt || order.date)
    );

    const periodMovements = movements.filter((movement) => isInPeriod(movement.movementDate));

    const grossRevenue = activeOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
    const paidRevenue = activeOrders.reduce((acc, o) => {
      const total = Number(o.total) || 0;
      const status = o.payment_status ?? 'paid';
      if (status === 'paid') return acc + total;
      if (status === 'partial') return acc + Math.min(total, Math.max(0, Number(o.paid_amount) || 0));
      return acc;
    }, 0);
    const pendingRevenue = activeOrders.reduce((acc, o) => {
      const total = Number(o.total) || 0;
      const status = o.payment_status ?? 'paid';
      if (status === 'pending') return acc + total;
      if (status === 'partial') {
        const paid = Math.min(total, Math.max(0, Number(o.paid_amount) || 0));
        return acc + Math.max(0, total - paid);
      }
      return acc;
    }, 0);

    const cmv = activeOrders.reduce((acc, o) => acc + (Number(o.totalCost) || 0), 0);
    const grossProfit = grossRevenue - cmv;
    const grossMargin = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;

    const operatingExpensesByCategory = new Map<string, number>();
    let supplyPurchasesInCash = 0;

    for (const movement of periodMovements) {
      if (movement.type !== 'expense') continue;
      const category = movement.category || 'Outras Despesas';
      const amount = Number(movement.amount) || 0;

      if (category === 'Compra de Insumos') {
        supplyPurchasesInCash += amount;
        continue;
      }

      if (EXCLUDED_OPERATING_EXPENSE_CATEGORIES.has(category)) {
        continue;
      }

      operatingExpensesByCategory.set(
        category,
        (operatingExpensesByCategory.get(category) || 0) + amount
      );
    }

    const operatingExpenseRows = Array.from(operatingExpensesByCategory.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const operatingExpenses = operatingExpenseRows.reduce((acc, row) => acc + row.amount, 0);
    const netProfit = grossProfit - operatingExpenses;
    const netMargin = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;

    const paymentMap = new Map<string, { count: number; total: number }>();
    for (const order of activeOrders) {
      const method = order.paymentMethod || 'Não informado';
      const current = paymentMap.get(method) || { count: 0, total: 0 };
      paymentMap.set(method, {
        count: current.count + 1,
        total: current.total + (Number(order.total) || 0),
      });
    }

    const paymentRows = Array.from(paymentMap.entries())
      .map(([method, data]) => ({ method, count: data.count, total: data.total }))
      .sort((a, b) => b.total - a.total);

    return {
      orderCount: activeOrders.length,
      grossRevenue,
      paidRevenue,
      pendingRevenue,
      cmv,
      grossProfit,
      grossMargin,
      operatingExpenseRows,
      operatingExpenses,
      netProfit,
      netMargin,
      supplyPurchasesInCash,
      paymentRows,
    };
  }, [orders, movements, period]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Loader className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Calculando resultado do período...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Resultado Gerencial (DRE Simplificado)</h2>
          <p className="text-sm text-muted-foreground">
            Compare faturamento, custo dos produtos vendidos (CMV) e despesas operacionais — independente do caixa estar aberto.
          </p>
        </div>
        <div className="w-full sm:w-52">
          <Select value={period} onValueChange={(value) => setPeriod(value as PeriodKey)}>
            <SelectTrigger aria-label="Selecionar período">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {PERIOD_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Faturamento (Receita Bruta)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{formatCurrency(summary.grossRevenue)}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.orderCount} pedido(s) ativo(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lucro Bruto</CardTitle>
            <TrendingUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold tabular-nums ${
                summary.grossProfit >= 0 ? 'text-success' : 'text-destructive'
              }`}
            >
              {formatCurrency(summary.grossProfit)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Margem bruta: {formatPercent(summary.grossMargin)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Despesas Operacionais</CardTitle>
            <TrendingDown className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums text-destructive">
              {formatCurrency(summary.operatingExpenses)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.operatingExpenseRows.length} categoria(s) no período
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resultado Líquido Estimado</CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold tabular-nums ${
                summary.netProfit >= 0 ? 'text-success' : 'text-destructive'
              }`}
            >
              {formatCurrency(summary.netProfit)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Margem líquida: {formatPercent(summary.netMargin)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Demonstrativo do Período ({PERIOD_LABELS[period]})</CardTitle>
            <CardDescription>
              Visão simplificada do lucro real das vendas após custos de receita e despesas fixas/retiradas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Linha</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right w-24">% Receita</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="font-semibold">
                    <TableCell>Faturamento (Receita Bruta)</TableCell>
                    <TableCell className="text-right">{formatCurrency(summary.grossRevenue)}</TableCell>
                    <TableCell className="text-right">
                      {summary.grossRevenue > 0 ? '100,0%' : '0,0%'}
                    </TableCell>
                  </TableRow>
                  <TableRow className="text-muted-foreground text-xs">
                    <TableCell className="pl-6">Recebido no caixa</TableCell>
                    <TableCell className="text-right">{formatCurrency(summary.paidRevenue)}</TableCell>
                    <TableCell className="text-right">—</TableCell>
                  </TableRow>
                  <TableRow className="text-muted-foreground text-xs">
                    <TableCell className="pl-6">Encomendas a receber (pendente)</TableCell>
                    <TableCell className="text-right">{formatCurrency(summary.pendingRevenue)}</TableCell>
                    <TableCell className="text-right">—</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>(-) CMV (Custo dos Produtos Vendidos)</TableCell>
                    <TableCell className="text-right text-destructive">
                      -{formatCurrency(summary.cmv)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {summary.grossRevenue > 0
                        ? formatPercent((summary.cmv / summary.grossRevenue) * 100)
                        : '0,0%'}
                    </TableCell>
                  </TableRow>
                  <TableRow className="bg-muted/40 font-semibold">
                    <TableCell>(=) Lucro Bruto</TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${
                        summary.grossProfit >= 0 ? 'text-success' : 'text-destructive'
                      }`}
                    >
                      {formatCurrency(summary.grossProfit)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(summary.grossMargin)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>(-) Despesas Operacionais</TableCell>
                    <TableCell className="text-right tabular-nums text-destructive">
                      -{formatCurrency(summary.operatingExpenses)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {summary.grossRevenue > 0
                        ? formatPercent((summary.operatingExpenses / summary.grossRevenue) * 100)
                        : '0,0%'}
                    </TableCell>
                  </TableRow>
                  {summary.operatingExpenseRows.map((row) => (
                    <TableRow key={row.category} className="text-muted-foreground text-xs">
                      <TableCell className="pl-6">{row.category}</TableCell>
                      <TableCell className="text-right tabular-nums">-{formatCurrency(row.amount)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {summary.grossRevenue > 0
                          ? formatPercent((row.amount / summary.grossRevenue) * 100)
                          : '0,0%'}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/60 font-bold text-base">
                    <TableCell>(=) Resultado Líquido Estimado</TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${
                        summary.netProfit >= 0 ? 'text-success' : 'text-destructive'
                      }`}
                    >
                      {formatCurrency(summary.netProfit)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(summary.netMargin)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vendas por Forma de Pagamento</CardTitle>
              <CardDescription>Pedidos ativos no período selecionado.</CardDescription>
            </CardHeader>
            <CardContent>
              {summary.paymentRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum pedido neste período.</p>
              ) : (
                <div className="space-y-3">
                  {summary.paymentRows.map((row) => (
                    <div
                      key={row.method}
                      className="flex items-center justify-between gap-2 text-sm border-b pb-2 last:border-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate font-medium">{row.method}</span>
                        <Badge variant="secondary" className="text-xs shrink-0">
                          {row.count}
                        </Badge>
                      </div>
                      <span className="font-semibold shrink-0">{formatCurrency(row.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs space-y-1.5">
              <p>
                <strong>Compras de insumos no caixa:</strong>{' '}
                {formatCurrency(summary.supplyPurchasesInCash)}
              </p>
              <p>
                Compras de ingredientes saem do <strong>caixa</strong> no momento da compra, mas entram neste
                demonstrativo (DRE) conforme os produtos são vendidos através do <strong>CMV</strong>. Assim o custo
                não é contado duas vezes.
              </p>
            </AlertDescription>
          </Alert>
        </div>
      </div>
    </div>
  );
}
