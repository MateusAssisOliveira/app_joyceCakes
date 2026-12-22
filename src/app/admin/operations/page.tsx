"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getOrders, getSupplies, getCashRegisterById, getFinancialMovements } from "@/services";
import type { CashRegister, FinancialMovement, Order, Supply } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle, CheckCircle2, HelpCircle, ShieldCheck, TrendingUp, Wrench } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useActiveTenant } from "@/hooks/use-active-tenant";

function CardTitleHelp({
  icon: Icon,
  title,
  help,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  help: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-5 w-5" />
      <span>{title}</span>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={`Ajuda: ${title}`}
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="max-w-xs text-sm">{help}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

export default function OperationsPage() {
  const { activeTenantId, userProfile } = useActiveTenant();
  const tenantId = activeTenantId;
  const [ordersData, setOrdersData] = useState<Order[]>([]);
  const [suppliesData, setSuppliesData] = useState<Supply[]>([]);
  const [activeCashRegister, setActiveCashRegister] = useState<CashRegister | null>(null);
  const [movementsData, setMovementsData] = useState<FinancialMovement[]>([]);
  const [simPrice, setSimPrice] = useState("35");
  const [simCost, setSimCost] = useState("12");
  const [simCostDelta, setSimCostDelta] = useState("10");

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  useEffect(() => {
    const active = true;
    if (!tenantId) {
      setOrdersData([]);
      return;
    }

    const loadOrders = async () => {
      try {
        const fetchedOrders = await getOrders(tenantId);
        if (!active) return;
        setOrdersData(
          fetchedOrders.filter((order) => {
            const createdAt = order.createdAt
              ? (typeof order.createdAt === 'object' && 'toDate' in order.createdAt)
                ? order.createdAt.toDate()
                : new Date(order.createdAt)
              : new Date();
            return createdAt >= today;
          })
        );
      } catch (error) {
        console.error("Falha ao carregar pedidos:", error);
        if (!active) return;
        setOrdersData([]);
      } finally {
      }
    };

    loadOrders();
  }, [tenantId, today]);

  useEffect(() => {
    const active = true;
    if (!tenantId) {
      setSuppliesData([]);
      return;
    }

    const loadSupplies = async () => {
      try {
        const fetchedSupplies = await getSupplies(null, tenantId);
        if (!active) return;
        setSuppliesData(fetchedSupplies.filter((supply) => supply.isActive !== false));
      } catch (error) {
        console.error("Falha ao carregar insumos:", error);
        if (!active) return;
        setSuppliesData([]);
      } finally {
      }
    };

    loadSupplies();
  }, [tenantId]);

  useEffect(() => {
    const active = true;
    const cashRegisterId = userProfile?.activeCashRegisterId;
    if (!tenantId || !cashRegisterId) {
      setActiveCashRegister(null);
      return;
    }

    const loadCashRegister = async () => {
      try {
        const fetchedCashRegister = await getCashRegisterById(null, cashRegisterId, tenantId);
        if (!active) return;
        setActiveCashRegister(fetchedCashRegister);
      } catch (error) {
        console.error("Falha ao carregar caixa ativo:", error);
        if (!active) return;
        setActiveCashRegister(null);
      } finally {
      }
    };

    loadCashRegister();
  }, [tenantId, userProfile?.activeCashRegisterId]);

  useEffect(() => {
    const active = true;
    if (!tenantId || !activeCashRegister?.id) {
      setMovementsData([]);
      return;
    }

    const loadMovements = async () => {
      try {
        const fetchedMovements = await getFinancialMovements(null, activeCashRegister.id, tenantId);
        if (!active) return;
        setMovementsData(fetchedMovements);
      } catch (error) {
        console.error("Falha ao carregar movimentos financeiros:", error);
        if (!active) return;
        setMovementsData([]);
      } finally {
      }
    };

    loadMovements();
  }, [tenantId, activeCashRegister?.id]);

  const todayOrders = useMemo(() => ordersData, [ordersData]);
  const supplies = useMemo(() => suppliesData, [suppliesData]);
  const movements = useMemo(() => movementsData, [movementsData]);

  const replenishment = useMemo(() => {
    return supplies
      .filter((s) => s.minStock > 0)
      .map((s) => {
        const ratio = s.minStock > 0 ? s.stock / s.minStock : 0;
        const daysLeft = Math.max(0, Math.round((ratio * 7)));
        const severity = ratio <= 0.6 ? "critical" : ratio <= 1 ? "warning" : "ok";
        return {
          id: s.id,
          name: s.name,
          stock: s.stock,
          minStock: s.minStock,
          unit: s.unit,
          suggestedOrder: Math.max(0, Math.ceil(s.minStock * 1.5 - s.stock)),
          daysLeft,
          severity,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 8);
  }, [supplies]);

  const actionableAlerts = useMemo(() => {
    const lowStockCount = replenishment.filter((r) => r.severity !== "ok").length;
    const ordersPending = todayOrders.filter((o) => o.status === "Pendente" || o.status === "Em Preparo").length;

    return [
      {
        id: "stock",
        title: "Reposição de estoque",
        description: `${lowStockCount} insumo(s) abaixo do ideal`,
        actionHref: "/admin/inventory",
        actionLabel: "Abrir estoque",
        critical: lowStockCount > 0,
      },
      {
        id: "orders",
        title: "Fila de pedidos",
        description: `${ordersPending} pedido(s) pendente(s) hoje`,
        actionHref: "/admin/orders",
        actionLabel: "Ir para pedidos",
        critical: ordersPending >= 5,
      },
    ];
  }, [replenishment, todayOrders]);

  const simulator = useMemo(() => {
    const price = Number(simPrice) || 0;
    const cost = Number(simCost) || 0;
    const delta = Number(simCostDelta) || 0;
    const adjustedCost = cost * (1 + delta / 100);
    const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
    const adjustedMargin = price > 0 ? ((price - adjustedCost) / price) * 100 : 0;
    return { margin, adjustedMargin, adjustedCost };
  }, [simPrice, simCost, simCostDelta]);

  const healthItems = useMemo(() => {
    return [
      {
        label: "Tenant ativo",
        value: tenantId ? "Conectado" : "Não selecionado",
        ok: Boolean(tenantId),
      },
      {
        label: "Caixa ativo",
        value: activeCashRegister ? "Aberto" : "Fechado",
        ok: Boolean(activeCashRegister),
      },
      {
        label: "Pedidos hoje",
        value: `${todayOrders.length}`,
        ok: true,
      },
      {
        label: "Insumos monitorados",
        value: `${supplies.length}`,
        ok: supplies.length > 0,
      },
    ];
  }, [tenantId, activeCashRegister, todayOrders.length, supplies.length]);

  const dailyClose = useMemo(() => {
    const doneOrders = todayOrders.filter((o) => o.status === "Entregue" || o.status === "Pronto para Retirada");
    const sales = doneOrders.reduce((sum, o) => sum + o.total, 0);
    const cost = doneOrders.reduce((sum, o) => sum + (o.totalCost || 0), 0);
    const grossProfit = sales - cost;
    const incomes = movements.filter((m) => m.type === "income").reduce((s, m) => s + m.amount, 0);
    const expenses = movements.filter((m) => m.type === "expense").reduce((s, m) => s + m.amount, 0);
    const netCash = incomes - expenses;

    const recommendations: string[] = [];
    if (grossProfit < 0) recommendations.push("Lucro bruto negativo hoje: revise preço/custo de itens vendidos.");
    if (netCash < 0) recommendations.push("Caixa líquido negativo: revisar despesas e lançamentos.");
    if (doneOrders.length === 0) recommendations.push("Sem pedidos concluídos hoje: confirme operação/horário.");
    if (recommendations.length === 0) recommendations.push("Operação saudável hoje.");

    return { sales, grossProfit, netCash, doneOrders: doneOrders.length, recommendations };
  }, [todayOrders, movements]);

  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold">Operações Inteligentes</h1>
        <p className="text-muted-foreground mt-2">
          Use esta página para decidir rápido: o que comprar, o que corrigir e como fechar o dia.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>
              <CardTitleHelp
                icon={TrendingUp}
                title="O que comprar hoje"
                help="Mostra os itens com maior risco de faltar e sugere quantidade de compra."
              />
            </CardTitle>
            <CardDescription>Itens com risco de faltar, com sugestão de quantidade.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground">Priorize os itens com menor número de dias restantes.</p>
            {replenishment.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-muted-foreground">
                    {item.stock}/{item.minStock} {item.unit} · sugerido comprar {item.suggestedOrder}
                  </p>
                </div>
                <Badge variant={item.severity === "critical" ? "destructive" : item.severity === "warning" ? "secondary" : "outline"}>
                  {item.daysLeft}d
                </Badge>
              </div>
            ))}
            <Button asChild className="w-full mt-2"><Link href="/admin/inventory">Gerar ação no estoque</Link></Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <CardTitleHelp
                icon={AlertTriangle}
                title="Prioridades agora"
                help="Lista o que precisa de ação imediata e já oferece botão direto para resolver."
              />
            </CardTitle>
            <CardDescription>O que exige ação imediata, com atalho direto.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {actionableAlerts.map((alert) => (
              <div key={alert.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                <div>
                  <p className="font-medium">{alert.title}</p>
                  <p className="text-sm text-muted-foreground">{alert.description}</p>
                </div>
                <Button size="sm" variant={alert.critical ? "default" : "outline"} asChild>
                  <Link href={alert.actionHref}>{alert.actionLabel}</Link>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <CardTitleHelp
                icon={Wrench}
                title="Simular preço e margem"
                help="Teste cenários de preço e custo antes de alterar produtos no catálogo."
              />
            </CardTitle>
            <CardDescription>Teste cenários antes de alterar preço no catálogo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label htmlFor="sim-price">Preço</Label>
                <Input id="sim-price" value={simPrice} onChange={(e) => setSimPrice(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="sim-cost">Custo</Label>
                <Input id="sim-cost" value={simCost} onChange={(e) => setSimCost(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="sim-delta">Custo +%</Label>
                <Input id="sim-delta" value={simCostDelta} onChange={(e) => setSimCostDelta(e.target.value)} />
              </div>
            </div>
            <p className="text-sm">Margem atual: <span className="font-semibold">{simulator.margin.toFixed(1)}%</span></p>
            <p className="text-sm">Custo ajustado: <span className="font-semibold">R$ {simulator.adjustedCost.toFixed(2)}</span></p>
            <p className="text-sm">Margem projetada: <span className="font-semibold">{simulator.adjustedMargin.toFixed(1)}%</span></p>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/admin/products/margin-analysis">Abrir análise completa</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <CardTitleHelp
              icon={ShieldCheck}
              title="Saúde técnica"
              help="Resumo rápido da conexão com o Supabase, tenant ativo e dados monitorados."
            />
          </CardTitle>
          <CardDescription>Resumo rápido do status da operação no Supabase.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {healthItems.map((item) => (
            <div key={item.label} className="flex items-center justify-between rounded-md border p-2">
              <span>{item.label}</span>
              <span className={item.ok ? "text-emerald-700 font-medium" : "text-amber-700 font-medium"}>
                {item.value}
              </span>
            </div>
          ))}
          <Button variant="outline" className="w-full" onClick={() => window.location.reload()}>
            Atualizar diagnóstico
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <CardTitleHelp
              icon={CheckCircle2}
              title="Fechamento do dia"
              help="Mostra o resumo financeiro diário e recomendações para decisão."
            />
          </CardTitle>
          <CardDescription>Resumo financeiro diário com recomendações objetivas.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <div className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">Vendas concluídas</p>
            <p className="text-lg font-semibold">{dailyClose.doneOrders}</p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">Faturamento</p>
            <p className="text-lg font-semibold">R$ {dailyClose.sales.toFixed(2)}</p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">Lucro bruto estimado</p>
            <p className="text-lg font-semibold">R$ {dailyClose.grossProfit.toFixed(2)}</p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">Caixa líquido</p>
            <p className="text-lg font-semibold">R$ {dailyClose.netCash.toFixed(2)}</p>
          </div>
          <div className="md:col-span-4 rounded-md border p-3">
            <p className="text-sm font-medium mb-2">Recomendações</p>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {dailyClose.recommendations.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



