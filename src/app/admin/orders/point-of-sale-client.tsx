"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Eye,
  Printer,
  Pencil,
  Loader,
  Banknote,
  Search,
  CalendarClock,
  Copy,
  MessageCircle,
  ClipboardList,
  Zap,
} from "lucide-react";
import { cancelOrder, settleOrderPayment, updateOrderStatus } from "@/services";
import type { Order, OrderStatus, Product } from "@/types";
import { OrderReceipt } from "@/components/admin/order-receipt";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/design-system/empty-state";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { useCurrentUser, useSupabaseCollection } from "@/supabase";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NewOrderDialog } from "@/components/admin/orders/new-order-dialog";
import { PosQuickSale } from "@/components/admin/orders/pos-quick-sale";
import { useActiveTenant } from "@/hooks/use-active-tenant";
import { toDate } from "@/lib/timestamp-utils";
import {
  buildOrderWhatsAppText,
  buildWhatsAppShareUrl,
  getOrderRemainingAmount,
} from "@/lib/order-whatsapp";
import { getZodErrorMessage, receivePaymentSchema } from "@/lib/schemas";

type OrderFilter =
  | "all"
  | "today_deliveries"
  | "next_7d"
  | "unpaid"
  | "open"
  | "delivered"
  | "canceled";

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const getStatusVariant = (status: OrderStatus) => {
  switch (status) {
    case "Pendente":
      return "default";
    case "Em Preparo":
      return "secondary";
    case "Pronto para Retirada":
      return "default";
    case "Entregue":
      return "default";
    case "Cancelado":
      return "destructive";
    default:
      return "outline";
  }
};

function getPaymentBadge(order: Order) {
  if (order.payment_status === "partial") {
    const remaining = getOrderRemainingAmount(order);
    return {
      label: `Sinal pago (falta ${formatBRL(remaining)})`,
      className: "border-sky-300 bg-sky-50 text-sky-800",
    };
  }
  if (order.payment_status === "pending") {
    return {
      label: "Pendente no caixa",
      className: "border-amber-300 bg-amber-50 text-amber-800",
    };
  }
  if (order.payment_status === "refunded") {
    return {
      label: "Estornado",
      className: "border-red-300 bg-red-50 text-red-700",
    };
  }
  return {
    label: "Pago no caixa",
    className: "border-emerald-300 bg-emerald-50 text-emerald-800",
  };
}

function getDeliveryInfo(order: Order) {
  const delivery = toDate(order.delivery_date);
  if (!delivery) return null;

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const end7d = new Date(startToday);
  end7d.setDate(end7d.getDate() + 6);
  end7d.setHours(23, 59, 59, 999);

  const isActive = order.status !== "Entregue" && order.status !== "Cancelado";
  const isToday = delivery >= startToday && delivery <= endToday;
  const isNext7d = delivery >= startToday && delivery <= end7d;
  const isOverdue = isActive && delivery < startToday;

  const label = `${delivery.toLocaleDateString("pt-BR")} ${delivery.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

  return {
    delivery,
    isToday,
    isNext7d,
    isOverdue,
    badgeLabel: isOverdue
      ? `Atrasada · ${label}`
      : isToday
        ? `Hoje · ${delivery.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
        : label,
    badgeClass: isOverdue
      ? "border-red-300 bg-red-50 text-red-700"
      : isToday
        ? "border-amber-300 bg-amber-50 text-amber-800"
        : "border-border bg-muted/50 text-muted-foreground",
  };
}

type PointOfSaleClientProps = {
  products: Product[];
};

export function PointOfSaleClient({ products }: PointOfSaleClientProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderPendingCancel, setOrderPendingCancel] = useState<Order | null>(null);
  const [orderToSettle, setOrderToSettle] = useState<Order | null>(null);
  const [settleAmountInput, setSettleAmountInput] = useState("");
  const [settleMethod, setSettleMethod] = useState("Dinheiro");
  const [isCanceling, setIsCanceling] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState<OrderFilter>("all");
  const [activeTab, setActiveTab] = useState<"orders" | "pos">("orders");
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "pos") {
      setActiveTab("pos");
    }
  }, []);

  const { user } = useCurrentUser();
  const { activeTenantId } = useActiveTenant();

  const { data: ordersData, isLoading: areOrdersLoading } = useSupabaseCollection<Order>("orders", {
    enabled: Boolean(activeTenantId),
    filters: activeTenantId ? [{ column: "tenantId", value: activeTenantId }] : [],
    orderBy: { column: "createdAt", ascending: false },
  });

  const orders = useMemo(() => ordersData ?? [], [ordersData]);

  const filterCounts = useMemo(() => {
    let todayDeliveries = 0;
    let next7d = 0;
    let unpaid = 0;
    let open = 0;
    let delivered = 0;
    let canceled = 0;

    for (const order of orders) {
      const delivery = getDeliveryInfo(order);
      const isCanceled = order.status === "Cancelado";
      const isDelivered = order.status === "Entregue";

      if (isCanceled) {
        canceled += 1;
        continue;
      }
      if (isDelivered) {
        delivered += 1;
      } else {
        open += 1;
        if (delivery?.isToday) todayDeliveries += 1;
        if (delivery?.isNext7d) next7d += 1;
      }

      if (order.payment_status === "pending" || order.payment_status === "partial") {
        unpaid += 1;
      }
    }

    return {
      all: orders.length,
      today_deliveries: todayDeliveries,
      next_7d: next7d,
      unpaid,
      open,
      delivered,
      canceled,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return orders.filter((order) => {
      if (query) {
        const customer = (order.customerName || "").toLowerCase();
        const number = (order.orderNumber || "").toLowerCase();
        if (!customer.includes(query) && !number.includes(query)) {
          return false;
        }
      }

      const isCanceled = order.status === "Cancelado";
      const isDelivered = order.status === "Entregue";
      const delivery = getDeliveryInfo(order);

      switch (activeFilter) {
        case "today_deliveries":
          return !isCanceled && !isDelivered && Boolean(delivery?.isToday);
        case "next_7d":
          return !isCanceled && !isDelivered && Boolean(delivery?.isNext7d);
        case "unpaid":
          return (
            !isCanceled &&
            (order.payment_status === "pending" || order.payment_status === "partial")
          );
        case "open":
          return !isCanceled && !isDelivered;
        case "delivered":
          return isDelivered;
        case "canceled":
          return isCanceled;
        default:
          return true;
      }
    });
  }, [orders, searchTerm, activeFilter]);

  const handleStatusChange = async (order: Order, newStatus: OrderStatus) => {
    if (order.status === "Cancelado") return;
    if (newStatus === "Cancelado") {
      setOrderPendingCancel(order);
      return;
    }

    try {
      await updateOrderStatus(order.id, newStatus, activeTenantId || undefined);
      toast({
        title: "Status Atualizado!",
        description: `Pedido ${order.orderNumber} alterado para "${newStatus}".`,
      });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro", description: e.message });
    }
  };

  const handleConfirmCancel = async () => {
    if (!orderPendingCancel) return;
    setIsCanceling(true);
    try {
      const result = await cancelOrder(orderPendingCancel.id, activeTenantId || undefined);
      const refundedText =
        typeof result.refunded_amount === "number" && result.refunded_amount > 0
          ? ` Estorno de ${formatBRL(result.refunded_amount)} registrado no caixa.`
          : "";
      toast({
        title: "Pedido Cancelado",
        description:
          result.payment_status === "refunded"
            ? `Pedido ${orderPendingCancel.orderNumber} cancelado com devolução de estoque.${refundedText}`
            : `Pedido ${orderPendingCancel.orderNumber} cancelado com devolução de estoque.`,
      });
      setOrderPendingCancel(null);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao cancelar", description: e.message });
    } finally {
      setIsCanceling(false);
    }
  };

  const openSettleDialog = (order: Order) => {
    const remaining = getOrderRemainingAmount(order);
    setOrderToSettle(order);
    setSettleAmountInput(remaining.toFixed(2));
    setSettleMethod(order.paymentMethod || "Dinheiro");
  };

  const handleConfirmSettle = async () => {
    if (!orderToSettle) return;
    const remaining = getOrderRemainingAmount(orderToSettle);
    const numericAmount = Number(settleAmountInput.replace(",", ".").trim());

    const parsed = receivePaymentSchema.safeParse({
      amount: numericAmount,
      paymentMethod: settleMethod,
    });
    if (!parsed.success) {
      toast({
        variant: "destructive",
        title: "Dados inválidos",
        description: getZodErrorMessage(parsed.error),
      });
      return;
    }

    if (parsed.data.amount > remaining + 0.005) {
      toast({
        variant: "destructive",
        title: "Valor acima do restante",
        description: `O saldo restante deste pedido é ${formatBRL(remaining)}.`,
      });
      return;
    }

    setIsSettling(true);
    try {
      const result = await settleOrderPayment(
        orderToSettle.id,
        parsed.data.paymentMethod,
        activeTenantId || undefined,
        parsed.data.amount
      );
      toast({
        title: result.payment_status === "paid" ? "Pedido quitado no caixa" : "Pagamento parcial registrado",
        description:
          result.payment_status === "paid"
            ? `${formatBRL(result.paid_now)} lançado no caixa aberto.`
            : `${formatBRL(result.paid_now)} recebido. Restante: ${formatBRL(result.remaining)}.`,
      });
      setOrderToSettle(null);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao receber", description: e.message });
    } finally {
      setIsSettling(false);
    }
  };

  const handleCopySummary = async (order: Order) => {
    try {
      const text = buildOrderWhatsAppText(order);
      await navigator.clipboard.writeText(text);
      toast({
        title: "Resumo copiado!",
        description: "Cole no WhatsApp da cliente.",
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Não foi possível copiar",
        description: "Use o botão WhatsApp para abrir a mensagem pronta.",
      });
    }
  };

  const handleShareWhatsApp = (order: Order) => {
    const text = buildOrderWhatsAppText(order);
    const url = buildWhatsAppShareUrl(text);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handlePrint = () => window.print();
  const getEditOrderUrl = (order: Order) => `/admin/orders/edit?id=${encodeURIComponent(order.id)}`;
  const getOrderDateLabel = (order: Order): string => {
    const parsed = toDate(order.createdAt);
    return parsed ? parsed.toLocaleDateString("pt-BR") : "";
  };

  const filterChips: { key: OrderFilter; label: string; count: number }[] = [
    { key: "all", label: "Todos", count: filterCounts.all },
    { key: "today_deliveries", label: "Entregas hoje", count: filterCounts.today_deliveries },
    { key: "next_7d", label: "Próx. 7 dias", count: filterCounts.next_7d },
    { key: "unpaid", label: "A receber", count: filterCounts.unpaid },
    { key: "open", label: "Em aberto", count: filterCounts.open },
    { key: "delivered", label: "Entregues", count: filterCounts.delivered },
    { key: "canceled", label: "Cancelados", count: filterCounts.canceled },
  ];

  if (areOrdersLoading && !ordersData) {
    return (
      <div className="flex flex-1 w-full flex-col items-center justify-center gap-4">
        <Loader className="h-8 w-8 animate-spin text-primary" />
        <div className="text-center">
          <p className="text-lg font-semibold">Carregando pedidos...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as "orders" | "pos")}
        className="w-full flex-1 flex flex-col gap-4"
      >
        <TabsList className="grid w-full sm:max-w-md grid-cols-2 h-11">
          <TabsTrigger value="orders" className="gap-1.5 text-xs sm:text-sm">
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span className="truncate">Pedidos & Encomendas</span>
          </TabsTrigger>
          <TabsTrigger value="pos" className="gap-1.5 text-xs sm:text-sm">
            <Zap className="h-4 w-4 shrink-0" />
            <span className="truncate">Modo POS Rápido</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pos" className="mt-0 flex-1">
          <PosQuickSale
            products={products || []}
            user={user}
            tenantId={activeTenantId || undefined}
          />
        </TabsContent>

        <TabsContent value="orders" className="mt-0 flex-1 flex flex-col">
      <Card className="w-full flex-1 flex flex-col">
        <CardHeader className="gap-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <CardTitle>Pedidos Recebidos</CardTitle>
              <CardDescription>
                Visualize e gerencie encomendas, entregas e recebimentos em tempo real.
              </CardDescription>
            </div>
            <NewOrderDialog products={products || []} user={user} tenantId={activeTenantId || undefined} />
          </div>

          <div className="flex flex-col gap-3">
            <div className="relative w-full sm:max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por cliente ou nº do pedido..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filterChips.map((chip) => {
                const isSelected = activeFilter === chip.key;
                return (
                  <Button
                    key={chip.key}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    className="h-8 text-xs gap-1.5"
                    onClick={() => setActiveFilter(chip.key)}
                  >
                    <span>{chip.label}</span>
                    <Badge
                      variant={isSelected ? "secondary" : "outline"}
                      className="h-4 px-1 text-[10px] leading-none"
                    >
                      {chip.count}
                    </Badge>
                  </Button>
                );
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 px-3 pb-3 sm:px-6 sm:pb-6">
          <div className="space-y-3 md:hidden">
            {filteredOrders.map((order) => {
              const payBadge = getPaymentBadge(order);
              const delivery = getDeliveryInfo(order);
              const isCanceled = order.status === "Cancelado";
              const isUnpaid =
                (order.payment_status === "pending" || order.payment_status === "partial") &&
                !isCanceled;
              return (
                <div key={order.id} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{order.customerName || "Cliente Balcão"}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.orderNumber} - {getOrderDateLabel(order)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <Badge variant="outline" className={cn("text-[10px]", payBadge.className)}>
                          {payBadge.label}
                        </Badge>
                        {delivery && (
                          <Badge variant="outline" className={cn("text-[10px] gap-1", delivery.badgeClass)}>
                            <CalendarClock className="h-3 w-3" />
                            {delivery.badgeLabel}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-semibold shrink-0">{formatBRL(order.total)}</p>
                  </div>

                  <div className="mt-3">
                    {isCanceled ? (
                      <Badge variant="destructive" className="w-full justify-center py-1.5">
                        Cancelado
                      </Badge>
                    ) : (
                      <Select
                        name={`status-mobile-${order.id}`}
                        value={order.status}
                        onValueChange={(value: OrderStatus) => handleStatusChange(order, value)}
                      >
                        <SelectTrigger id={`status-mobile-trigger-${order.id}`} className="tap-target w-full">
                          <Badge
                            variant={getStatusVariant(order.status)}
                            className={cn(
                              "w-full justify-start border-none",
                              order.status === "Em Preparo" && "bg-amber-500 text-white hover:bg-amber-500/90",
                              order.status === "Pendente" && "bg-yellow-500 text-white hover:bg-yellow-500/90",
                              order.status === "Pronto para Retirada" && "bg-blue-500 text-white hover:bg-blue-500/90",
                              order.status === "Entregue" && "bg-emerald-500 text-white hover:bg-emerald-500/90"
                            )}
                          >
                            {order.status}
                          </Badge>
                        </SelectTrigger>
                        <SelectContent>
                          {["Pendente", "Em Preparo", "Pronto para Retirada", "Entregue", "Cancelado"].map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {isUnpaid && (
                    <Button
                      className="mt-2 w-full tap-target"
                      size="sm"
                      onClick={() => openSettleDialog(order)}
                    >
                      <Banknote className="mr-2 h-4 w-4" />
                      Receber no caixa
                    </Button>
                  )}

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Button
                      variant="outline"
                      className="tap-target px-2"
                      onClick={() => handleShareWhatsApp(order)}
                      title="Enviar resumo no WhatsApp"
                    >
                      <MessageCircle className="mr-1 h-4 w-4 text-emerald-600" />
                      <span className="text-xs">Whats</span>
                    </Button>
                    {isCanceled ? (
                      <Button variant="outline" className="tap-target px-2" disabled>
                        <Pencil className="mr-1 h-4 w-4" />
                        <span className="text-xs">Editar</span>
                      </Button>
                    ) : (
                      <Button variant="outline" className="tap-target px-2" asChild>
                        <Link href={getEditOrderUrl(order)}>
                          <Pencil className="mr-1 h-4 w-4" />
                          <span className="text-xs">Editar</span>
                        </Link>
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      className="tap-target px-2"
                      title="Visualizar Detalhes"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <Eye className="mr-1 h-4 w-4" />
                      <span className="text-xs">Detalhes</span>
                    </Button>
                  </div>
                </div>
              );
            })}
            {filteredOrders.length === 0 && (
              <EmptyState
                variant="orders"
                title={
                  orders.length === 0
                    ? "Nenhum pedido em aberto no momento."
                    : "Nenhum pedido encontrado para este filtro."
                }
              />
            )}
          </div>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pedido / Entrega</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Pagamento</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => {
                  const payBadge = getPaymentBadge(order);
                  const delivery = getDeliveryInfo(order);
                  const isCanceled = order.status === "Cancelado";
                  const isUnpaid =
                    (order.payment_status === "pending" || order.payment_status === "partial") &&
                    !isCanceled;
                  return (
                    <TableRow key={order.id}>
                      <TableCell>
                        <div className="font-medium">{order.customerName || "Cliente Balcão"}</div>
                        <div className="text-xs text-muted-foreground">
                          {order.orderNumber} - {getOrderDateLabel(order)}
                        </div>
                        {delivery && (
                          <Badge
                            variant="outline"
                            className={cn("mt-1 text-[10px] gap-1", delivery.badgeClass)}
                          >
                            <CalendarClock className="h-3 w-3" />
                            {delivery.badgeLabel}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{formatBRL(order.total)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("text-xs", payBadge.className)}>
                          {payBadge.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center">
                          {isCanceled ? (
                            <Badge variant="destructive" className="w-full max-w-[180px] justify-center py-1.5">
                              Cancelado
                            </Badge>
                          ) : (
                            <Select
                              name={`status-${order.id}`}
                              value={order.status}
                              onValueChange={(value: OrderStatus) => handleStatusChange(order, value)}
                            >
                              <SelectTrigger id={`status-trigger-${order.id}`} className="w-full max-w-[180px] h-9">
                                <Badge
                                  variant={getStatusVariant(order.status)}
                                  className={cn(
                                    "w-full justify-start border-none",
                                    order.status === "Em Preparo" && "bg-amber-500 text-white hover:bg-amber-500/90",
                                    order.status === "Pendente" && "bg-yellow-500 text-white hover:bg-yellow-500/90",
                                    order.status === "Pronto para Retirada" && "bg-blue-500 text-white hover:bg-blue-500/90",
                                    order.status === "Entregue" && "bg-emerald-500 text-white hover:bg-emerald-500/90"
                                  )}
                                >
                                  {order.status}
                                </Badge>
                              </SelectTrigger>
                              <SelectContent>
                                {["Pendente", "Em Preparo", "Pronto para Retirada", "Entregue", "Cancelado"].map((status) => (
                                  <SelectItem key={status} value={status}>
                                    {status}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        {isUnpaid && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openSettleDialog(order)}
                          >
                            <Banknote className="mr-1 h-3.5 w-3.5" />
                            Receber
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Enviar resumo no WhatsApp"
                          onClick={() => handleShareWhatsApp(order)}
                        >
                          <MessageCircle className="h-4 w-4 text-emerald-600" />
                        </Button>
                        {!isCanceled && (
                          <Button variant="ghost" size="icon" title="Editar Pedido" asChild>
                            <Link href={getEditOrderUrl(order)}>
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Visualizar Detalhes"
                          onClick={() => setSelectedOrder(order)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filteredOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="p-4">
                      <EmptyState
                        variant="orders"
                        title={
                          orders.length === 0
                            ? "Nenhum pedido em aberto no momento."
                            : "Nenhum pedido encontrado para este filtro."
                        }
                      />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog de Detalhes, Recibo e WhatsApp */}
      <Dialog
        open={Boolean(selectedOrder)}
        onOpenChange={(isOpen) => !isOpen && setSelectedOrder(null)}
      >
        {selectedOrder && (
          <DialogContent className="max-w-md print:hidden">
            <DialogHeader>
              <DialogTitle>Detalhes do Pedido {selectedOrder.orderNumber}</DialogTitle>
            </DialogHeader>
            <OrderReceipt order={selectedOrder} />
            <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-between">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopySummary(selectedOrder)}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Copiar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleShareWhatsApp(selectedOrder)}
                >
                  <MessageCircle className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp
                </Button>
              </div>
              <div className="flex gap-2 justify-end">
                <DialogClose asChild>
                  <Button variant="outline" size="sm">
                    Fechar
                  </Button>
                </DialogClose>
                <Button size="sm" onClick={handlePrint}>
                  <Printer className="mr-1.5 h-3.5 w-3.5" />
                  Imprimir
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Dialog de Recebimento (Total ou Parcial) */}
      <Dialog
        open={Boolean(orderToSettle)}
        onOpenChange={(isOpen) => !isOpen && !isSettling && setOrderToSettle(null)}
      >
        {orderToSettle && (
          <DialogContent className="w-[95vw] max-w-md">
            <DialogHeader>
              <DialogTitle>Registrar Recebimento</DialogTitle>
              <DialogDescription>
                Pedido <strong>{orderToSettle.orderNumber}</strong> · Saldo restante:{" "}
                <strong>{formatBRL(getOrderRemainingAmount(orderToSettle))}</strong>
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="settle-amount">Valor recebido agora</Label>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0 text-xs"
                    onClick={() => setSettleAmountInput(getOrderRemainingAmount(orderToSettle).toFixed(2))}
                  >
                    Quitar total
                  </Button>
                </div>
                <Input
                  id="settle-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={settleAmountInput}
                  onChange={(e) => setSettleAmountInput(e.target.value)}
                  disabled={isSettling}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="settle-method">Forma de pagamento</Label>
                <Select
                  value={settleMethod}
                  onValueChange={setSettleMethod}
                  disabled={isSettling}
                >
                  <SelectTrigger id="settle-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                    <SelectItem value="PIX">PIX</SelectItem>
                    <SelectItem value="Cartão de Crédito">Cartão de Crédito</SelectItem>
                    <SelectItem value="Cartão de Débito">Cartão de Débito</SelectItem>
                    <SelectItem value="Transferência">Transferência</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="gap-2 sm:justify-end">
              <Button
                variant="outline"
                onClick={() => setOrderToSettle(null)}
                disabled={isSettling}
              >
                Cancelar
              </Button>
              <Button onClick={handleConfirmSettle} disabled={isSettling}>
                {isSettling && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                Confirmar recebimento
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <AlertDialog
        open={Boolean(orderPendingCancel)}
        onOpenChange={(open) => !open && !isCanceling && setOrderPendingCancel(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar pedido {orderPendingCancel?.orderNumber}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação devolve o estoque dos produtos com controle ativo e, se o pedido já teve pagamento
              (total ou sinal) no caixa, registra o estorno automaticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCanceling}>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmCancel} disabled={isCanceling}>
              {isCanceling && <Loader className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar cancelamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {selectedOrder && <OrderReceipt order={selectedOrder} className="hidden print:block" />}
    </>
  );
}
