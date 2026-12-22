import type { Order } from "@/types";
import { toDate } from "@/lib/timestamp-utils";

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function getOrderPaidAmount(order: Order): number {
  if (order.payment_status === "paid") {
    return typeof order.paid_amount === "number" && order.paid_amount > 0
      ? order.paid_amount
      : Number(order.total) || 0;
  }
  if (order.payment_status === "partial") {
    return Math.max(0, Number(order.paid_amount) || 0);
  }
  return 0;
}

export function getOrderRemainingAmount(order: Order): number {
  if (order.status === "Cancelado" || order.payment_status === "paid" || order.payment_status === "refunded") {
    return 0;
  }
  return Math.max(0, (Number(order.total) || 0) - getOrderPaidAmount(order));
}

export function buildOrderWhatsAppText(order: Order): string {
  const lines: string[] = [];
  lines.push(`*Pedido ${order.orderNumber}*`);

  if (order.customerName?.trim()) {
    lines.push(`Cliente: ${order.customerName.trim()}`);
  }

  const deliveryDate = toDate(order.delivery_date);
  if (deliveryDate) {
    const dateStr = deliveryDate.toLocaleDateString("pt-BR");
    const timeStr = deliveryDate.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    lines.push(`Entrega/Retirada: ${dateStr} às ${timeStr}`);
  }

  lines.push("");
  lines.push("*Itens:*");
  for (const item of order.items || []) {
    const subtotal = (Number(item.price) || 0) * (Number(item.quantity) || 0);
    lines.push(`• ${item.quantity}x ${item.productName} — ${formatBRL(subtotal)}`);
  }

  lines.push("");
  lines.push(`*Total:* ${formatBRL(Number(order.total) || 0)}`);

  const paidAmount = getOrderPaidAmount(order);
  const remaining = getOrderRemainingAmount(order);

  if (order.payment_status === "paid") {
    lines.push(`Pagamento: Pago (${order.paymentMethod})`);
  } else if (order.payment_status === "partial") {
    lines.push(`Sinal pago: ${formatBRL(paidAmount)} (${order.paymentMethod})`);
    lines.push(`*Restante na entrega:* ${formatBRL(remaining)}`);
  } else if (order.payment_status === "pending") {
    lines.push(`Pagamento: Pendente (${order.paymentMethod}) — ${formatBRL(remaining)}`);
  } else if (order.payment_status === "refunded") {
    lines.push("Pagamento: Estornado");
  }

  if (order.notes?.trim()) {
    lines.push("");
    lines.push(`Obs.: ${order.notes.trim()}`);
  }

  lines.push("");
  lines.push("Obrigado pela preferência! 🎂");

  return lines.join("\n");
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
