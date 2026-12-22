import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import type { Order } from "@/types";
import { cn } from "@/lib/utils";
import { toDate } from "@/lib/timestamp-utils";
import { getOrderPaidAmount, getOrderRemainingAmount } from "@/lib/order-whatsapp";
import { CakeSlice } from "lucide-react";

interface OrderReceiptProps {
  order: Order;
  className?: string;
}

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function OrderReceipt({ order, className }: OrderReceiptProps) {
  const orderDate = toDate(order.createdAt || order.date) ?? new Date();
  const deliveryDate = toDate(order.delivery_date);
  const paidAmount = getOrderPaidAmount(order);
  const remaining = getOrderRemainingAmount(order);
  const showPaymentBreakdown =
    order.payment_status === "partial" || order.payment_status === "pending";

  return (
    <div className={cn("p-4 border rounded-lg bg-background", className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CakeSlice className="h-6 w-6 text-primary" />
          <span className="font-headline text-xl font-bold">Doce Caixa</span>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-bold">Recibo do Pedido</h2>
          <p className="text-sm text-muted-foreground">{order.orderNumber || order.id}</p>
        </div>
      </div>

      <Separator className="my-4" />

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="font-semibold">Cliente:</p>
          <p>{order.customerName || "Cliente Balcão"}</p>
        </div>
        <div className="text-right">
          <p className="font-semibold">Data do Pedido:</p>
          <p>{orderDate.toLocaleString("pt-BR")}</p>
        </div>
        {deliveryDate && (
          <div className="col-span-2 rounded-md border bg-muted/40 px-3 py-2">
            <p className="font-semibold text-xs uppercase tracking-wide text-muted-foreground">
              Entrega / Retirada
            </p>
            <p className="font-medium">
              {deliveryDate.toLocaleDateString("pt-BR")} às{" "}
              {deliveryDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        )}
      </div>

      <Separator className="my-4" />

      <h3 className="font-semibold mb-2 text-sm">Itens do Pedido:</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="h-8">Produto</TableHead>
            <TableHead className="h-8 text-center">Qtd.</TableHead>
            <TableHead className="h-8 text-right">Subtotal</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {order.items.map((item) => (
            <TableRow key={item.productId}>
              <TableCell className="py-2">{item.productName}</TableCell>
              <TableCell className="py-2 text-center">{item.quantity}</TableCell>
              <TableCell className="py-2 text-right">
                {formatBRL(item.price * item.quantity)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2} className="text-right font-bold text-base">
              Total
            </TableCell>
            <TableCell className="text-right font-bold text-base">
              {formatBRL(order.total)}
            </TableCell>
          </TableRow>
          {showPaymentBreakdown && (
            <>
              <TableRow>
                <TableCell colSpan={2} className="text-right text-sm text-emerald-700 py-1.5">
                  Pago ({order.paymentMethod})
                </TableCell>
                <TableCell className="text-right text-sm text-emerald-700 py-1.5">
                  {formatBRL(paidAmount)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell colSpan={2} className="text-right text-sm font-semibold text-amber-700 py-1.5">
                  Saldo restante
                </TableCell>
                <TableCell className="text-right text-sm font-semibold text-amber-700 py-1.5">
                  {formatBRL(remaining)}
                </TableCell>
              </TableRow>
            </>
          )}
        </TableFooter>
      </Table>

      {order.notes?.trim() && (
        <>
          <Separator className="my-4" />
          <div className="text-sm">
            <p className="font-semibold text-xs uppercase tracking-wide text-muted-foreground mb-1">
              Observações
            </p>
            <p className="whitespace-pre-wrap text-muted-foreground">{order.notes.trim()}</p>
          </div>
        </>
      )}

      <Separator className="my-4" />

      <div className="text-center text-xs text-muted-foreground mt-4">
        <p>Obrigado pela sua preferência!</p>
        <p>www.docecaixa.com</p>
      </div>
    </div>
  );
}
