"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
  ClipboardList,
  DollarSign,
  Loader,
  Package,
  PlusCircle,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useActiveTenant } from "@/hooks/use-active-tenant";
import { toDate } from "@/lib/timestamp-utils";
import { cn } from "@/lib/utils";
import { useSupabase, useSupabaseCollection, useSupabaseDocument } from "@/supabase";
import type { CashRegister, FinancialMovement, Order, Supply } from "@/types";

type ProfileRow = {
  user_id: string;
  active_tenant_id: string | null;
  active_cash_register_id: string | null;
};

function KpiCard({
  title,
  value,
  description,
  icon: Icon,
  accentClassName,
  href,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClassName?: string;
  href?: string;
}) {
  const inner = (
    <div
      className={cn(
        "rounded-xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors",
        href && "hover:border-primary/40 hover:bg-accent/30"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold tracking-tight truncate">{value}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <div className={cn("rounded-xl bg-primary/10 p-2.5 text-primary shrink-0", accentClassName)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function DashboardPage() {
  const { user, isLoading: isUserLoading } = useSupabase();
  const { activeTenantId, isLoading: isTenantLoading } = useActiveTenant();

  const { data: profile } = useSupabaseDocument<ProfileRow>("profiles", user?.id, {
    idColumn: "user_id",
    enabled: Boolean(user?.id),
  });

  const tenantId = profile?.active_tenant_id || activeTenantId || null;
  const activeCashRegisterId = profile?.active_cash_register_id || null;

  const { data: ordersData, isLoading: isOrdersLoading } = useSupabaseCollection<Order>("orders", {
    enabled: Boolean(tenantId),
    filters: tenantId ? [{ column: "tenantId", value: tenantId }] : [],
    orderBy: { column: "createdAt", ascending: false },
  });

  const { data: suppliesData, isLoading: isSuppliesLoading } = useSupabaseCollection<Supply>("supplies", {
    enabled: Boolean(tenantId),
    filters: tenantId ? [{ column: "tenantId", value: tenantId }] : [],
  });

  const { data: activeRegister } = useSupabaseDocument<CashRegister>(
    "cash_registers",
    activeCashRegisterId,
    {
      enabled: Boolean(tenantId && activeCashRegisterId),
      filters: tenantId ? [{ column: "tenantId", value: tenantId }] : [],
    }
  );

  const { data: movementsData } = useSupabaseCollection<FinancialMovement>("financial_movements", {
    enabled: Boolean(tenantId && activeRegister?.id),
    filters:
      tenantId && activeRegister?.id
        ? [
            { column: "tenantId", value: tenantId },
            { column: "cashRegisterId", value: activeRegister.id },
          ]
        : [],
  });

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const orders = useMemo(() => ordersData ?? [], [ordersData]);
  const supplies = useMemo(
    () => (suppliesData ?? []).filter((s) => s.isActive !== false),
    [suppliesData]
  );

  const metrics = useMemo(() => {
    const todayOrders = orders.filter((order) => {
      if (order.status === "Cancelado") return false;
      const created = toDate(order.createdAt);
      return created ? created >= todayStart : false;
    });

    const revenueToday = todayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const costToday = todayOrders.reduce((sum, o) => sum + (Number(o.totalCost) || 0), 0);
    const profitToday = revenueToday - costToday;
    const marginToday = revenueToday > 0 ? (profitToday / revenueToday) * 100 : 0;

    const openOrders = orders
      .filter(
        (o) =>
          o.status === "Pendente" ||
          o.status === "Em Preparo" ||
          o.status === "Pronto para Retirada"
      )
      .sort((a, b) => {
        const da = toDate(a.delivery_date)?.getTime() ?? Number.POSITIVE_INFINITY;
        const db = toDate(b.delivery_date)?.getTime() ?? Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return (toDate(b.createdAt)?.getTime() ?? 0) - (toDate(a.createdAt)?.getTime() ?? 0);
      });
    const pendingCashCount = orders.filter(
      (o) =>
        o.status !== "Cancelado" &&
        (o.payment_status === "pending" || o.payment_status === "partial")
    ).length;

    let cashBalance = 0;
    if (activeRegister) {
      const movements = movementsData ?? [];
      const incomes = movements
        .filter((m) => m.type === "income")
        .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
      const expenses = movements
        .filter((m) => m.type === "expense")
        .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
      cashBalance = (Number(activeRegister.initialBalance) || 0) + incomes - expenses;
    }

    return {
      todayOrdersCount: todayOrders.length,
      revenueToday,
      profitToday,
      marginToday,
      openOrders,
      pendingCashCount,
      cashBalance,
    };
  }, [orders, todayStart, activeRegister, movementsData]);

  const urgentSupplies = useMemo(() => {
    return supplies
      .filter((s) => (Number(s.minStock) || 0) > 0 && (Number(s.stock) || 0) <= (Number(s.minStock) || 0))
      .map((s) => {
        const stock = Number(s.stock) || 0;
        const minStock = Number(s.minStock) || 0;
        const ratio = minStock > 0 ? stock / minStock : 1;
        return {
          id: s.id,
          name: s.name,
          stock,
          minStock,
          unit: s.unit,
          suggestedBuy: Math.max(1, Math.ceil(minStock * 1.5 - stock)),
          ratio,
          isCritical: ratio <= 0.6,
        };
      })
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 8);
  }, [supplies]);

  if (isUserLoading || isTenantLoading || (isOrdersLoading && !ordersData) || (isSuppliesLoading && !suppliesData)) {
    return (
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-4">
        <Loader className="h-8 w-8 animate-spin text-primary" />
        <div className="text-center">
          <p className="text-lg font-semibold">Carregando seu painel...</p>
          <p className="text-sm text-muted-foreground">Buscando pedidos, estoque e caixa.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <Card className="glass-panel overflow-hidden border-primary/20">
        <CardHeader className="relative pb-4">
          <div className="absolute -right-12 -top-12 h-36 w-36 rounded-full bg-primary/10 blur-2xl" />
          <CardTitle className="font-headline text-2xl sm:text-3xl tracking-tight">
            Resumo do Dia
          </CardTitle>
          <CardDescription className="max-w-2xl text-sm md:text-base">
            Acompanhe vendas, lucro estimado, status do caixa e o que precisa de reposição agora.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/orders">
              <PlusCircle className="mr-2 h-4 w-4" />
              Novo Pedido
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/cash-flow">
              <Banknote className="mr-2 h-4 w-4" />
              Financeiro
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/inventory">
              <Warehouse className="mr-2 h-4 w-4" />
              Estoque
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/products">
              <Package className="mr-2 h-4 w-4" />
              Produtos
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Faturamento hoje"
          value={formatBRL(metrics.revenueToday)}
          description={`${metrics.todayOrdersCount} pedido(s) hoje`}
          icon={DollarSign}
          href="/admin/orders"
        />
        <KpiCard
          title="Lucro bruto estimado"
          value={formatBRL(metrics.profitToday)}
          description={
            metrics.revenueToday > 0
              ? `Margem de ${metrics.marginToday.toFixed(1)}% (vendas − CMV)`
              : "Sem vendas registradas hoje"
          }
          icon={TrendingUp}
          accentClassName={
            metrics.profitToday < 0
              ? "bg-red-500/10 text-red-600"
              : "bg-emerald-500/10 text-emerald-600"
          }
          href="/admin/products"
        />
        <KpiCard
          title="Pedidos em aberto"
          value={String(metrics.openOrders.length)}
          description={
            metrics.pendingCashCount > 0
              ? `${metrics.pendingCashCount} pendente(s) no caixa`
              : "Nenhum pendente no caixa"
          }
          icon={ClipboardList}
          accentClassName={
            metrics.openOrders.length > 0
              ? "bg-amber-500/10 text-amber-600"
              : undefined
          }
          href="/admin/orders"
        />
        <KpiCard
          title="Caixa"
          value={activeRegister ? "Aberto" : "Fechado"}
          description={
            activeRegister
              ? `Saldo atual: ${formatBRL(metrics.cashBalance)}`
              : "Abra o caixa para lançar recebimentos"
          }
          icon={Banknote}
          accentClassName={
            activeRegister
              ? "bg-emerald-500/10 text-emerald-600"
              : "bg-muted text-muted-foreground"
          }
          href="/admin/cash-flow"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="surface-card flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Compras urgentes
              </CardTitle>
              <CardDescription>
                Insumos abaixo ou no limite do estoque mínimo.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/inventory">
                Ver estoque
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 space-y-2">
            {urgentSupplies.length === 0 ? (
              <div className="flex h-32 items-center justify-center rounded-lg border border-dashed text-center text-sm text-muted-foreground px-4">
                Tudo em dia! Nenhum insumo abaixo do estoque mínimo.
              </div>
            ) : (
              urgentSupplies.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.stock}/{item.minStock} {item.unit} · sugerido comprar{" "}
                      <strong>
                        {item.suggestedBuy} {item.unit}
                      </strong>
                    </p>
                  </div>
                  <Badge variant={item.isCritical ? "destructive" : "secondary"}>
                    {item.isCritical ? "Crítico" : "Atenção"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="surface-card flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ClipboardList className="h-5 w-5 text-primary" />
                Fila ativa de pedidos
              </CardTitle>
              <CardDescription>
                Pedidos pendentes, em preparo ou prontos para retirada.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/orders">
                Abrir PDV
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 space-y-2">
            {metrics.openOrders.length === 0 ? (
              <div className="flex h-32 items-center justify-center rounded-lg border border-dashed text-center text-sm text-muted-foreground px-4">
                Nenhum pedido em aberto no momento.
              </div>
            ) : (
              metrics.openOrders.slice(0, 8).map((order) => {
                const deliveryDate = toDate(order.delivery_date);
                const endToday = new Date(todayStart);
                endToday.setHours(23, 59, 59, 999);
                const isDeliveryToday = Boolean(
                  deliveryDate && deliveryDate >= todayStart && deliveryDate <= endToday
                );
                const isDeliveryOverdue = Boolean(deliveryDate && deliveryDate < todayStart);

                return (
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{order.customerName || "Cliente Balcão"}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.orderNumber} · {formatBRL(Number(order.total) || 0)}
                      </p>
                      {deliveryDate && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "mt-1 text-[10px] gap-1",
                            isDeliveryOverdue
                              ? "border-red-300 bg-red-50 text-red-700"
                              : isDeliveryToday
                                ? "border-amber-300 bg-amber-50 text-amber-800"
                                : "border-border bg-muted/50 text-muted-foreground"
                          )}
                        >
                          <CalendarClock className="h-3 w-3" />
                          {isDeliveryOverdue
                            ? `Atrasada · ${deliveryDate.toLocaleDateString("pt-BR")}`
                            : isDeliveryToday
                              ? `Entrega hoje · ${deliveryDate.toLocaleTimeString("pt-BR", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}`
                              : `Entrega · ${deliveryDate.toLocaleDateString("pt-BR")} ${deliveryDate.toLocaleTimeString(
                                  "pt-BR",
                                  { hour: "2-digit", minute: "2-digit" }
                                )}`}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge
                        variant="secondary"
                        className={cn(
                          order.status === "Pendente" && "bg-yellow-500/15 text-yellow-800 border-yellow-300",
                          order.status === "Em Preparo" && "bg-amber-500/15 text-amber-800 border-amber-300",
                          order.status === "Pronto para Retirada" && "bg-blue-500/15 text-blue-800 border-blue-300"
                        )}
                      >
                        {order.status}
                      </Badge>
                      {(order.payment_status === "pending" || order.payment_status === "partial") && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px]",
                            order.payment_status === "partial"
                              ? "border-sky-300 bg-sky-50 text-sky-800"
                              : "border-amber-300 bg-amber-50 text-amber-800"
                          )}
                        >
                          {order.payment_status === "partial" ? "Sinal pago" : "Pendente no caixa"}
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
