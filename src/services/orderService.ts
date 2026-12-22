import type { Order, OrderItem, OrderPaymentStatus, OrderStatus } from "@/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { serializeObject } from "./utils";
import { resolveTenantIdOrThrow } from "@/lib/tenant";

type NewOrderData = {
  userId?: string;
  tenantId?: string;
  customerName?: string;
  paymentMethod: string;
  total: number;
  items: OrderItem[];
  notes?: string;
  deliveryDate?: string | null;
  initialPayment?: number | null;
  allowUnknownProducts?: boolean;
};

export type CreateOrderResult = {
  id: string;
  orderNumber: string;
  total: number;
  totalCost: number;
  payment_status: OrderPaymentStatus;
  paid_amount: number;
  delivery_date: string | null;
  cashRegisterId: string | null;
};

export const addOrder = async (newOrderData: NewOrderData): Promise<CreateOrderResult> => {
  const currentTenantId = resolveTenantIdOrThrow(newOrderData.tenantId || newOrderData.userId);
  const client = getSupabaseBrowserClient();

  const { data, error } = await client.rpc("create_order_atomic", {
    p_tenant_id: currentTenantId,
    p_customer_name: newOrderData.customerName ?? "",
    p_payment_method: newOrderData.paymentMethod,
    p_items: newOrderData.items,
    p_notes: newOrderData.notes ?? "",
    p_allow_unknown_products: newOrderData.allowUnknownProducts === true,
    p_delivery_date: newOrderData.deliveryDate || null,
    p_initial_payment:
      typeof newOrderData.initialPayment === "number" ? newOrderData.initialPayment : null,
  });

  if (error) throw error;
  return data as CreateOrderResult;
};

export const updateOrder = async (
  orderId: string,
  updatedData: { items: OrderItem[]; total: number },
  tenantId?: string
): Promise<void> => {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  const client = getSupabaseBrowserClient();

  const { error } = await client.rpc("update_order_items_atomic", {
    p_tenant_id: currentTenantId,
    p_order_id: orderId,
    p_items: updatedData.items,
  });

  if (error) throw error;
};

export const cancelOrder = async (
  orderId: string,
  tenantId?: string
): Promise<{
  canceled?: boolean;
  already_canceled?: boolean;
  payment_status: OrderPaymentStatus;
  refunded_amount?: number;
}> => {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  const client = getSupabaseBrowserClient();

  const { data, error } = await client.rpc("cancel_order_atomic", {
    p_tenant_id: currentTenantId,
    p_order_id: orderId,
  });

  if (error) throw error;
  return data as {
    canceled?: boolean;
    already_canceled?: boolean;
    payment_status: OrderPaymentStatus;
    refunded_amount?: number;
  };
};

export type SettleOrderPaymentResult = {
  settled: boolean;
  cashRegisterId: string;
  paymentMethod: string;
  paid_now: number;
  paid_amount: number;
  remaining: number;
  payment_status: OrderPaymentStatus;
};

export const settleOrderPayment = async (
  orderId: string,
  paymentMethod?: string,
  tenantId?: string,
  amount?: number
): Promise<SettleOrderPaymentResult> => {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  const client = getSupabaseBrowserClient();

  const { data, error } = await client.rpc("settle_order_payment_atomic", {
    p_tenant_id: currentTenantId,
    p_order_id: orderId,
    p_payment_method: paymentMethod ?? null,
    p_amount: typeof amount === "number" ? amount : null,
  });

  if (error) throw error;
  return data as SettleOrderPaymentResult;
};

export const updateOrderStatus = async (
  orderId: string,
  status: OrderStatus,
  tenantId?: string
): Promise<void> => {
  if (status === "Cancelado") {
    await cancelOrder(orderId, tenantId);
    return;
  }

  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  const client = getSupabaseBrowserClient();

  const { error } = await client
    .from("orders")
    .update({ status })
    .eq("tenantId", currentTenantId)
    .eq("id", orderId)
    .neq("status", "Cancelado");

  if (error) {
    throw error;
  }
};

export const getOrderById = async (orderId: string, tenantId?: string): Promise<Order | null> => {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  const client = getSupabaseBrowserClient();

  const { data, error } = await client
    .from("orders")
    .select("*")
    .eq("tenantId", currentTenantId)
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw error;
  return data ? serializeObject(data as Order) : null;
};

export const getOrders = async (tenantId?: string): Promise<Order[]> => {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  const client = getSupabaseBrowserClient();

  const { data, error } = await client
    .from("orders")
    .select("*")
    .eq("tenantId", currentTenantId)
    .order("createdAt", { ascending: false });

  if (error) throw error;

  return serializeObject((data ?? []) as Order[]);
};
