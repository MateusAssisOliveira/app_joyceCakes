"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CreditCard,
  DollarSign,
  Loader,
  Lock,
  LockOpen,
  Package,
  ShoppingCart,
  Warehouse,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/design-system/kpi-card";
import { EmptyState } from "@/components/design-system/empty-state";
import { useActiveTenant } from "@/hooks/use-active-tenant";
import { getIngredientImage } from "@/lib/ingredient-assets";
import { toDate } from "@/lib/timestamp-utils";
import { useSupabase, useSupabaseCollection, useSupabaseDocument } from "@/supabase";
import type { CashRegister, FinancialMovement, Order, Supply } from "@/types";

type ProfileRow = {
  user_id: string;
  active_tenant_id: string | null;
  active_cash_register_id: string | null;
};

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
      .filter(
        (s) =>
          (Number(s.minStock) || 0) > 0 &&
          (Number(s.stock) || 0) <= (Number(s.minStock) || 0)
      )
      .map((s) => {
        const stock = Number(s.stock) || 0;
        const minStock = Number(s.minStock) || 0;
        const ratio = minStock > 0 ? stock / minStock : 1;
        return {
          id: s.id,
          name: s.name,
          type: s.type,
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

  if (
    isUserLoading ||
    isTenantLoading ||
    (isOrdersLoading && !ordersData) ||
    (isSuppliesLoading && !suppliesData)
  ) {
    return (
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-4 py-16">
        <Loader className="h-8 w-8 animate-spin text-primary" />
        <div className="text-center">
          <p className="font-headline text-lg font-semibold">Carregando seu painel...</p>
          <p className="text-sm text-muted-foreground">Buscando pedidos, estoque e caixa.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 sm:gap-6">
      {/* Área Superior — Boas-vindas com Cupcake Hero */}
      <section className="relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#FFF5EF] via-[#FFF0EC] to-[#F8DDE0]/75 px-5 py-6 sm:px-8 sm:py-7">
        <Image
          src="/assets/decorations/hero-flourish.svg"
          alt=""
          width={600}
          height={180}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-full w-auto opacity-80"
          unoptimized
        />

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <h1 className="font-headline text-3xl sm:text-[36px] font-bold leading-tight tracking-tight text-foreground">
              Olá, seja bem-vindo(a)!
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-muted-foreground">
              Gerencie sua confeitaria de forma simples e eficiente.
            </p>
            <div className="mt-3 h-1 w-14 rounded-full bg-champagne" />
          </div>

          <div className="hidden sm:flex shrink-0 items-center justify-end pr-2 md:pr-6">
            <Image
              src="/assets/hero/cupcake-hero.jpg"
              alt="Cupcake artesanal de chocolate Doce Caixa"
              width={210}
              height={210}
              priority
              className="h-[140px] w-[140px] md:h-[175px] md:w-[175px] rounded-full object-cover mix-blend-multiply drop-shadow-md"
              unoptimized
            />
          </div>
        </div>
      </section>

      {/* Resumo do Dia */}
      <Card className="relative overflow-hidden border-border">
        <Image
          src="/assets/decorations/card-wave-blush.svg"
          alt=""
          width={420}
          height={140}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-full w-[60%] object-cover object-right opacity-90"
          unoptimized
        />
        <CardHeader className="relative z-10 pb-3 sm:pb-4">
          <div className="flex items-start gap-3.5 sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <CardTitle className="font-headline text-[22px] sm:text-[26px] font-bold">
                Resumo do Dia
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Acompanhe vendas, lucro estimado, status do caixa e o que precisa de reposição agora.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative z-10 flex flex-wrap gap-2.5 pt-0">
          <Button asChild className="min-w-[140px]">
            <Link href="/admin/orders?mode=pos">
              <ShoppingCart className="h-4 w-4" />
              Novo Pedido
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/cash-flow">
              <CreditCard className="h-4 w-4" />
              Financeiro
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/inventory">
              <Warehouse className="h-4 w-4" />
              Estoque
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/products">
              <Package className="h-4 w-4" />
              Produtos
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* 4 Indicadores Financeiros */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Faturamento hoje"
          value={formatBRL(metrics.revenueToday)}
          description={`${metrics.todayOrdersCount} pedido(s) hoje`}
          icon={ShoppingCart}
          tone="rose"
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
          icon={DollarSign}
          tone="success"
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
          icon={Package}
          tone="warning"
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
          tone="lilac"
          cornerIcon={activeRegister ? LockOpen : Lock}
          href="/admin/cash-flow"
        />
      </div>

      {/* Compras urgentes + Fila ativa de pedidos */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <Card className="flex min-w-0 flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <CardTitle>Compras urgentes</CardTitle>
                <CardDescription>
                  Insumos abaixo ou no limite do estoque mínimo.
                </CardDescription>
              </div>
            </div>
            <Link
              href="/admin/inventory"
              className="inline-flex shrink-0 items-center gap-1 text-xs sm:text-sm font-medium text-foreground hover:text-primary transition-colors pt-1"
            >
              Ver estoque
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1 space-y-2.5">
            {urgentSupplies.length === 0 ? (
              <EmptyState
                variant="stock"
                title="Estoque em dia!"
                description="Nenhum insumo abaixo do estoque mínimo."
              />
            ) : (
              urgentSupplies.map((item) => {
                const imgSrc = getIngredientImage(item.name, item.type);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#F3D7DC] bg-[#FFF8F6] p-3 transition-colors hover:border-primary/35"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-card">
                        {imgSrc ? (
                          <Image
                            src={imgSrc}
                            alt={item.name}
                            width={56}
                            height={56}
                            className="h-full w-full object-cover"
                            unoptimized
                          />
                        ) : (
                          <Package className="h-6 w-6 text-primary/70" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{item.name}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {item.stock}/{item.minStock} {item.unit} · sugerido comprar{" "}
                          <strong className="text-foreground">
                            {item.suggestedBuy} {item.unit}
                          </strong>
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={item.isCritical ? "default" : "warning"}
                      className="shrink-0 px-3.5 py-1"
                    >
                      {item.isCritical ? "Crítico" : "Atenção"}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="flex min-w-0 flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <CardTitle>Fila ativa de pedidos</CardTitle>
                <CardDescription>
                  Pedidos pendentes, em preparo ou prontos para retirada.
                </CardDescription>
              </div>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex shrink-0 items-center gap-1 text-xs sm:text-sm font-medium text-foreground hover:text-primary transition-colors pt-1"
            >
              Abrir PDV
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1 space-y-2.5">
            {metrics.openOrders.length === 0 ? (
              <EmptyState
                variant="orders"
                title="Nenhum pedido em aberto no momento."
                className="h-full min-h-[168px]"
              />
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
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-[#FFF9F6] p-3 text-sm transition-colors hover:border-primary/35"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate text-foreground">
                        {order.customerName || "Cliente Balcão"}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {order.orderNumber} · {formatBRL(Number(order.total) || 0)}
                      </p>
                      {deliveryDate && (
                        <Badge
                          variant={
                            isDeliveryOverdue
                              ? "destructive"
                              : isDeliveryToday
                                ? "warning"
                                : "outline"
                          }
                          className="mt-1.5 text-[10px] gap-1"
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
                        variant={
                          order.status === "Pronto para Retirada"
                            ? "info"
                            : order.status === "Em Preparo"
                              ? "warning"
                              : "pending"
                        }
                      >
                        {order.status}
                      </Badge>
                      {(order.payment_status === "pending" ||
                        order.payment_status === "partial") && (
                        <Badge
                          variant={order.payment_status === "partial" ? "info" : "outline"}
                          className="text-[10px]"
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
