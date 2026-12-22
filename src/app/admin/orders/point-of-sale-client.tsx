"use client";

import { useState } from "react";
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
  DialogTrigger,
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
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Eye, Printer, Pencil, Loader, Banknote } from "lucide-react";
import { cancelOrder, settleOrderPayment, updateOrderStatus } from "@/services";
import type { Order, OrderPaymentStatus, OrderStatus, Product } from "@/types";
import { OrderReceipt } from "@/components/admin/order-receipt";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { useCurrentUser, useSupabaseCollection } from "@/supabase";
import { NewOrderDialog } from "@/components/admin/orders/new-order-dialog";
import { useActiveTenant } from "@/hooks/use-active-tenant";
import { toDate } from "@/lib/timestamp-utils";

const getStatusVariant = (status: OrderStatus) => {
  switch (status) {
    case "Pendente": return "default";
    case "Em Preparo": return "secondary";
    case "Pronto para Retirada": return "default";
    case "Entregue": return "default";
    case "Cancelado": return "destructive";
    default: return "outline";
  }
};

function getPaymentBadge(status?: OrderPaymentStatus) {
  if (status === "pending") {
    return {
      label: "Pendente no caixa",
      className: "border-amber-300 bg-amber-50 text-amber-800",
    };
  }
  if (status === "refunded") {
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

type PointOfSaleClientProps = {
  products: Product[];
};

export function PointOfSaleClient({ products }: PointOfSaleClientProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderPendingCancel, setOrderPendingCancel] = useState<Order | null>(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const [settlingOrderId, setSettlingOrderId] = useState<string | null>(null);
  const { toast } = useToast();

  const { user } = useCurrentUser();
  const { activeTenantId } = useActiveTenant();

  const { data: ordersData, isLoading: areOrdersLoading } = useSupabaseCollection<Order>("orders", {
    enabled: Boolean(activeTenantId),
    filters: activeTenantId ? [{ column: "tenantId", value: activeTenantId }] : [],
    orderBy: { column: "createdAt", ascending: false },
  });

  const orders = ordersData ?? [];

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
      toast({
        title: "Pedido Cancelado",
        description:
          result.payment_status === "refunded"
            ? `Pedido ${orderPendingCancel.orderNumber} cancelado com estorno no caixa e devolução de estoque.`
            : `Pedido ${orderPendingCancel.orderNumber} cancelado com devolução de estoque.`,
      });
      setOrderPendingCancel(null);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao cancelar", description: e.message });
    } finally {
      setIsCanceling(false);
    }
  };

  const handleSettleOrder = async (order: Order) => {
    setSettlingOrderId(order.id);
    try {
      await settleOrderPayment(order.id, order.paymentMethod, activeTenantId || undefined);
      toast({
        title: "Recebimento registrado",
        description: `Pedido ${order.orderNumber} lançado no caixa aberto.`,
      });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao receber", description: e.message });
    } finally {
      setSettlingOrderId(null);
    }
  };

  const handlePrint = () => window.print();
  const getEditOrderUrl = (order: Order) => `/admin/orders/edit?id=${encodeURIComponent(order.id)}`;
  const getOrderDateLabel = (order: Order): string => {
    const parsed = toDate(order.createdAt);
    return parsed ? parsed.toLocaleDateString("pt-BR") : "";
  };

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
      <Card className="w-full flex-1 flex flex-col">
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <CardTitle>Pedidos Recebidos</CardTitle>
              <CardDescription>
                Visualize e gerencie encomendas e vendas em tempo real.
              </CardDescription>
            </div>
            <NewOrderDialog products={products || []} user={user} tenantId={activeTenantId || undefined} />
          </div>
        </CardHeader>
        <CardContent className="flex-1 px-3 pb-3 sm:px-6 sm:pb-6">
          <div className="space-y-3 md:hidden">
            {orders.map((order) => {
              const payBadge = getPaymentBadge(order.payment_status);
              const isCanceled = order.status === "Cancelado";
              const isPendingPay = order.payment_status === "pending" && !isCanceled;
              return (
                <div key={order.id} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.orderNumber} - {getOrderDateLabel(order)}
                      </p>
                      <Badge variant="outline" className={cn("mt-1 text-[10px]", payBadge.className)}>
                        {payBadge.label}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold">
                      {order.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </p>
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
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  {isPendingPay && (
                    <Button
                      className="mt-2 w-full tap-target"
                      size="sm"
                      onClick={() => handleSettleOrder(order)}
                      disabled={settlingOrderId === order.id}
                    >
                      {settlingOrderId === order.id ? (
                        <Loader className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Banknote className="mr-2 h-4 w-4" />
                      )}
                      Receber no caixa
                    </Button>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {isCanceled ? (
                      <Button variant="outline" className="tap-target" disabled>
                        <Pencil className="mr-2 h-4 w-4" />
                        Editar
                      </Button>
                    ) : (
                      <Button variant="outline" className="tap-target" asChild>
                        <Link href={getEditOrderUrl(order)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </Link>
                      </Button>
                    )}
                    <Dialog
                      open={!!selectedOrder && selectedOrder.id === order.id}
                      onOpenChange={(isOpen) => !isOpen && setSelectedOrder(null)}
                    >
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          className="tap-target"
                          title="Visualizar Detalhes"
                          onClick={() => setSelectedOrder(order)}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Detalhes
                        </Button>
                      </DialogTrigger>
                      {selectedOrder && (
                        <DialogContent className="max-w-md print:hidden">
                          <DialogHeader>
                            <DialogTitle>Detalhes do Pedido {selectedOrder.orderNumber}</DialogTitle>
                          </DialogHeader>
                          <OrderReceipt order={selectedOrder} />
                          <DialogFooter className="gap-2 sm:justify-end">
                            <DialogClose asChild><Button variant="outline">Fechar</Button></DialogClose>
                            <Button onClick={handlePrint}><Printer className="mr-2 h-4 w-4" />Imprimir</Button>
                          </DialogFooter>
                        </DialogContent>
                      )}
                    </Dialog>
                  </div>
                </div>
              );
            })}
            {orders.length === 0 && (
              <div className="h-24 rounded-lg border text-center text-sm text-muted-foreground flex items-center justify-center">
                Nenhum pedido recebido ainda.
              </div>
            )}
          </div>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Caixa</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const payBadge = getPaymentBadge(order.payment_status);
                  const isCanceled = order.status === "Cancelado";
                  const isPendingPay = order.payment_status === "pending" && !isCanceled;
                  return (
                    <TableRow key={order.id}>
                      <TableCell>
                        <div className="font-medium">{order.customerName}</div>
                        <div className="text-xs text-muted-foreground">
                          {order.orderNumber} - {getOrderDateLabel(order)}
                        </div>
                      </TableCell>
                      <TableCell>
                        {order.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("text-xs", payBadge.className)}>
                          {payBadge.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center">
                          {isCanceled ? (
                            <Badge variant="destructive" className="w-44 justify-center py-1.5">
                              Cancelado
                            </Badge>
                          ) : (
                            <Select
                              name={`status-${order.id}`}
                              value={order.status}
                              onValueChange={(value: OrderStatus) => handleStatusChange(order, value)}
                            >
                              <SelectTrigger id={`status-trigger-${order.id}`} className="w-44 h-9">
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
                                  <SelectItem key={status} value={status}>{status}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        {isPendingPay && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSettleOrder(order)}
                            disabled={settlingOrderId === order.id}
                          >
                            {settlingOrderId === order.id ? (
                              <Loader className="mr-1 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Banknote className="mr-1 h-3.5 w-3.5" />
                            )}
                            Receber no caixa
                          </Button>
                        )}
                        {!isCanceled && (
                          <Button variant="ghost" size="icon" title="Editar Pedido" asChild>
                            <Link href={getEditOrderUrl(order)}><Pencil className="h-4 w-4" /></Link>
                          </Button>
                        )}
                        <Dialog
                          open={!!selectedOrder && selectedOrder.id === order.id}
                          onOpenChange={(isOpen) => !isOpen && setSelectedOrder(null)}
                        >
                          <DialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Visualizar Detalhes"
                              onClick={() => setSelectedOrder(order)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          {selectedOrder && (
                            <DialogContent className="max-w-md print:hidden">
                              <DialogHeader>
                                <DialogTitle>Detalhes do Pedido {selectedOrder.orderNumber}</DialogTitle>
                              </DialogHeader>
                              <OrderReceipt order={selectedOrder} />
                              <DialogFooter className="gap-2 sm:justify-end">
                                <DialogClose asChild><Button variant="outline">Fechar</Button></DialogClose>
                                <Button onClick={handlePrint}><Printer className="mr-2 h-4 w-4" />Imprimir</Button>
                              </DialogFooter>
                            </DialogContent>
                          )}
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {orders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      Nenhum pedido recebido ainda.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(orderPendingCancel)}
        onOpenChange={(open) => !open && !isCanceling && setOrderPendingCancel(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar pedido {orderPendingCancel?.orderNumber}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação devolve o estoque dos produtos com controle ativo e, se o pedido já foi pago no caixa, registra o estorno automaticamente.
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
