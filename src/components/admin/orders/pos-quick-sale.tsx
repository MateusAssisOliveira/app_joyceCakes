"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { buildOrderWhatsAppText, buildWhatsAppShareUrl } from "@/lib/order-whatsapp";
import { getZodErrorMessage, orderSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { addOrder } from "@/services";
import type { Order, OrderItem, Product } from "@/types";

type PosQuickSaleProps = {
  products: Product[];
  user: { uid: string } | null;
  tenantId?: string;
  onOrderCreated?: (orderId: string) => void;
};

const PAYMENT_OPTIONS = [
  { label: "PIX", value: "PIX" },
  { label: "Dinheiro", value: "Dinheiro" },
  { label: "Débito", value: "Cartão de Débito" },
  { label: "Crédito", value: "Cartão de Crédito" },
] as const;

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function PosQuickSale({
  products,
  user,
  tenantId,
  onOrderCreated,
}: PosQuickSaleProps) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [cartItems, setCartItems] = useState<OrderItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("PIX");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const activeProducts = useMemo(
    () => (products || []).filter((product) => product.isActive !== false),
    [products]
  );

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const product of activeProducts) {
      const cat = product.category?.trim();
      if (cat) unique.add(cat);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return activeProducts.filter((product) => {
      if (selectedCategory !== "all" && (product.category?.trim() || "") !== selectedCategory) {
        return false;
      }
      if (query) {
        const nameMatch = product.name.toLowerCase().includes(query);
        const categoryMatch = (product.category || "").toLowerCase().includes(query);
        return nameMatch || categoryMatch;
      }
      return true;
    });
  }, [activeProducts, searchTerm, selectedCategory]);

  const cartQtyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cartItems) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [cartItems]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  );

  const handleAddProduct = (product: Product) => {
    const currentQty = cartQtyById.get(product.id) || 0;
    if (product.track_stock && currentQty >= (Number(product.stock_quantity) || 0)) {
      toast({
        variant: "destructive",
        title: "Estoque atingido",
        description: `Disponível para "${product.name}": ${product.stock_quantity}.`,
      });
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          quantity: 1,
          price: product.price,
          costPrice: product.costPrice,
        },
      ];
    });
  };

  const handleUpdateQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }

    const product = activeProducts.find((p) => p.id === productId);
    if (product?.track_stock && nextQty > (Number(product.stock_quantity) || 0)) {
      toast({
        variant: "destructive",
        title: "Estoque atingido",
        description: `Disponível para "${product.name}": ${product.stock_quantity}.`,
      });
      return;
    }

    setCartItems((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity: nextQty } : item))
    );
  };

  const handleClearCart = () => {
    setCartItems([]);
    setNotes("");
    setCustomerName("");
  };

  const handleFinishSale = async () => {
    if (!user) return;

    const finalCustomer = customerName.trim() || "Cliente Balcão";
    const parsed = orderSchema.safeParse({
      customerName: finalCustomer,
      paymentMethod,
      notes,
      items: cartItems,
    });

    if (!parsed.success) {
      toast({
        variant: "destructive",
        title: "Não foi possível finalizar",
        description: getZodErrorMessage(parsed.error),
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await addOrder({
        userId: user.uid,
        tenantId,
        customerName: parsed.data.customerName,
        paymentMethod: parsed.data.paymentMethod,
        total: cartTotal,
        items: parsed.data.items,
        notes: parsed.data.notes,
        initialPayment: null,
      });

      const createdOrder: Order = {
        id: result.id,
        tenantId,
        orderNumber: result.orderNumber,
        createdAt: new Date().toISOString(),
        customerName: parsed.data.customerName,
        userId: user.uid,
        cashRegisterId: result.cashRegisterId,
        paymentMethod: parsed.data.paymentMethod,
        payment_status: result.payment_status,
        paid_amount: result.paid_amount,
        notes: parsed.data.notes,
        total: result.total,
        totalCost: result.totalCost,
        status: "Pendente",
        items: parsed.data.items,
      };

      setLastOrder(createdOrder);
      handleClearCart();
      setIsMobileCartOpen(false);
      onOrderCreated?.(result.id);

      toast({
        title:
          result.payment_status === "pending"
            ? `Pedido ${result.orderNumber} salvo (caixa fechado)`
            : `Venda ${result.orderNumber} finalizada!`,
        description:
          result.payment_status === "pending"
            ? `Total: ${formatBRL(result.total)}. Receba no caixa quando abrir.`
            : `Total: ${formatBRL(result.total)} lançado em ${parsed.data.paymentMethod}.`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao finalizar venda",
        description: error.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleShareLastOrder = () => {
    if (!lastOrder) return;
    const text = buildOrderWhatsAppText(lastOrder);
    window.open(buildWhatsAppShareUrl(text), "_blank", "noopener,noreferrer");
  };

  const renderCartContent = (compact = false) => (
    <div className="flex flex-col gap-3">
      {cartItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-center text-muted-foreground">
          <ShoppingBag className="mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm font-medium">Carrinho vazio</p>
          <p className="text-xs">Toque em um produto para adicionar.</p>
        </div>
      ) : (
        <ScrollArea className={compact ? "max-h-56 pr-2" : "max-h-64 pr-2"}>
          <div className="space-y-2">
            {cartItems.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-2 rounded-lg border bg-background p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatBRL(item.price)} × {item.quantity} ={" "}
                    <strong className="text-foreground">
                      {formatBRL(item.price * item.quantity)}
                    </strong>
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 tap-target"
                    onClick={() => handleUpdateQty(item.productId, item.quantity - 1)}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-7 text-center text-sm font-semibold">{item.quantity}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 tap-target"
                    onClick={() => handleUpdateQty(item.productId, item.quantity + 1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 tap-target text-destructive"
                    onClick={() => handleUpdateQty(item.productId, 0)}
                    title="Remover item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor={compact ? "pos-customer-mobile" : "pos-customer"} className="text-xs">
          Cliente (opcional)
        </Label>
        <Input
          id={compact ? "pos-customer-mobile" : "pos-customer"}
          placeholder="Cliente Balcão"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs">Forma de pagamento</Label>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENT_OPTIONS.map((option) => (
            <Button
              key={option.value}
              type="button"
              variant={paymentMethod === option.value ? "default" : "outline"}
              className="tap-target font-medium"
              onClick={() => setPaymentMethod(option.value)}
              disabled={isSubmitting}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={compact ? "pos-notes-mobile" : "pos-notes"} className="text-xs">
          Observação curta (opcional)
        </Label>
        <Input
          id={compact ? "pos-notes-mobile" : "pos-notes"}
          placeholder="Ex.: Sem cobertura, embrulho presente..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <div className="rounded-xl bg-muted/60 p-3 flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">Total ({cartCount})</span>
        <span className="text-xl font-bold tabular-nums">{formatBRL(cartTotal)}</span>
      </div>

      <Button
        type="button"
        size="lg"
        className="w-full min-h-12 text-base font-semibold"
        onClick={handleFinishSale}
        disabled={cartItems.length === 0 || isSubmitting}
      >
        {isSubmitting && <Loader className="mr-2 h-4 w-4 animate-spin" />}
        Finalizar Venda • {formatBRL(cartTotal)}
      </Button>
    </div>
  );

  return (
    <div className={cn("flex flex-col gap-4", cartCount > 0 && "pb-20 lg:pb-0")}>
      {lastOrder && (
        <Alert className="border-emerald-300 bg-emerald-50/90 text-emerald-950">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">
              Venda <strong>{lastOrder.orderNumber}</strong> registrada ({formatBRL(lastOrder.total)}).
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
                onClick={handleShareLastOrder}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Enviar no WhatsApp
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-emerald-800"
                onClick={() => setLastOrder(null)}
                aria-label="Fechar aviso"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* Grade de Produtos */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar produto para venda rápida..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
            {cartCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex text-muted-foreground"
                onClick={handleClearCart}
              >
                Limpar carrinho
              </Button>
            )}
          </div>

          {categories.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <Button
                type="button"
                size="sm"
                variant={selectedCategory === "all" ? "default" : "outline"}
                className="h-9 shrink-0 rounded-full px-4"
                onClick={() => setSelectedCategory("all")}
              >
                Todos
              </Button>
              {categories.map((category) => (
                <Button
                  key={category}
                  type="button"
                  size="sm"
                  variant={selectedCategory === category ? "default" : "outline"}
                  className="h-9 shrink-0 rounded-full px-4"
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </Button>
              ))}
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed text-center text-sm text-muted-foreground px-4">
              Nenhum produto ativo encontrado para esta busca.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const qtyInCart = cartQtyById.get(product.id) || 0;
                const isOutOfStock =
                  Boolean(product.track_stock) && (Number(product.stock_quantity) || 0) <= 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => handleAddProduct(product)}
                    className={cn(
                      "relative flex min-h-[112px] flex-col justify-between rounded-xl border bg-card p-3 text-left shadow-xs transition-all duration-150 active:scale-[0.98]",
                      qtyInCart > 0
                        ? "border-primary bg-secondary/40 ring-1 ring-primary/40"
                        : "hover:border-primary/40 hover:shadow-sm",
                      isOutOfStock && "cursor-not-allowed opacity-50"
                    )}
                  >
                    {qtyInCart > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground shadow">
                        {qtyInCart}
                      </span>
                    )}

                    <div className="space-y-1 min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">
                        {product.name}
                      </p>
                      {product.category && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {product.category}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-end justify-between gap-2">
                      <span className="text-base font-bold text-primary tabular-nums">
                        {formatBRL(product.price)}
                      </span>
                      {product.track_stock && (
                        <Badge
                          variant={isOutOfStock ? "destructive" : "secondary"}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {isOutOfStock ? "Esgotado" : `${product.stock_quantity} disp.`}
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Carrinho Fixo no Desktop */}
        <Card className="hidden lg:block lg:w-[320px] xl:w-[380px] lg:shrink-0 lg:sticky lg:top-24">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingBag className="h-4 w-4 text-primary" />
                Carrinho ({cartCount})
              </CardTitle>
              {cartCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={handleClearCart}
                >
                  Limpar
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-0">{renderCartContent(false)}</CardContent>
          <CardFooter className="pt-0">
            <p className="text-[11px] text-muted-foreground">
              Lança direto no caixa aberto. Se estiver fechado, salva como pedido a receber.
            </p>
          </CardFooter>
        </Card>
      </div>

      {/* Barra Flutuante Mobile */}
      {cartCount > 0 && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-30 lg:hidden">
          <Button
            type="button"
            size="lg"
            className="w-full h-14 rounded-2xl shadow-xl flex items-center justify-between px-4"
            onClick={() => setIsMobileCartOpen(true)}
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-foreground/20 px-1.5 text-xs font-bold">
                {cartCount}
              </span>
              {cartCount === 1 ? "1 item" : `${cartCount} itens`}
            </span>
            <span className="text-base font-bold">
              Ver Carrinho • {formatBRL(cartTotal)}
            </span>
          </Button>
        </div>
      )}

      {/* Dialog Carrinho Mobile */}
      <Dialog open={isMobileCartOpen} onOpenChange={setIsMobileCartOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90dvh] overflow-y-auto p-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-primary" />
              Finalizar Venda ({cartCount})
            </DialogTitle>
            <DialogDescription>
              Revise os itens e escolha a forma de pagamento.
            </DialogDescription>
          </DialogHeader>
          {renderCartContent(true)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
