'use client';

import { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PlusCircle, Trash2, Search, Loader, Minus, CalendarClock, X } from 'lucide-react';
import { addOrder } from '@/services';
import type { Product, OrderItem } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { getZodErrorMessage, orderSchema } from '@/lib/schemas';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';

type NewOrderDialogProps = {
  products: Product[];
  user: any;
  tenantId?: string;
};

type WizardStep = 1 | 2 | 3;
type PaymentTiming = 'auto_full' | 'partial' | 'later';

const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function NewOrderDialog({ products, user, tenantId }: NewOrderDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<WizardStep>(1);
  const [newOrderItems, setNewOrderItems] = useState<OrderItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Dinheiro');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [paymentTiming, setPaymentTiming] = useState<PaymentTiming>('auto_full');
  const [initialPaymentInput, setInitialPaymentInput] = useState('');
  const [notes, setNotes] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isProcessingOrder, setIsProcessingOrder] = useState(false);
  const { toast } = useToast();

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(searchTerm.toLowerCase()) && product.isActive !== false
    );
  }, [products, searchTerm]);

  const addProductToOrder = (product: Product) => {
    setNewOrderItems((prevItems) => {
      const existingItem = prevItems.find((item) => item.productId === product.id);
      if (existingItem) {
        return prevItems.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prevItems,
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

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setNewOrderItems((prevItems) => prevItems.filter((item) => item.productId !== productId));
    } else {
      setNewOrderItems((prevItems) =>
        prevItems.map((item) => (item.productId === productId ? { ...item, quantity } : item))
      );
    }
  };

  const incrementQuantity = (productId: string) => {
    const item = newOrderItems.find((entry) => entry.productId === productId);
    if (!item) return;
    updateQuantity(productId, item.quantity + 1);
  };

  const decrementQuantity = (productId: string) => {
    const item = newOrderItems.find((entry) => entry.productId === productId);
    if (!item) return;
    updateQuantity(productId, item.quantity - 1);
  };

  const newOrderTotal = useMemo(() => {
    return newOrderItems.reduce((total, item) => total + item.price * item.quantity, 0);
  }, [newOrderItems]);

  const parsedInitialPayment = useMemo(() => {
    if (paymentTiming === 'later') return 0;
    if (paymentTiming === 'auto_full') return undefined;
    const normalized = initialPaymentInput.replace(',', '.').trim();
    if (!normalized) return NaN;
    return Number(normalized);
  }, [paymentTiming, initialPaymentInput]);

  const previewPaidNow = useMemo(() => {
    if (paymentTiming === 'auto_full') return newOrderTotal;
    if (paymentTiming === 'later') return 0;
    if (typeof parsedInitialPayment !== 'number' || !Number.isFinite(parsedInitialPayment)) return 0;
    return Math.min(newOrderTotal, Math.max(0, parsedInitialPayment));
  }, [paymentTiming, parsedInitialPayment, newOrderTotal]);

  const previewRemaining = Math.max(0, newOrderTotal - previewPaidNow);

  const formattedDeliveryPreview = useMemo(() => {
    if (!deliveryDate) return null;
    const parsed = new Date(deliveryDate);
    if (Number.isNaN(parsed.getTime())) return null;
    return `${parsed.toLocaleDateString('pt-BR')} às ${parsed.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }, [deliveryDate]);

  const resetAndClose = () => {
    setStep(1);
    setNewOrderItems([]);
    setCustomerName('');
    setPaymentMethod('Dinheiro');
    setDeliveryDate('');
    setPaymentTiming('auto_full');
    setInitialPaymentInput('');
    setNotes('');
    setSearchTerm('');
    setIsProcessingOrder(false);
    setIsOpen(false);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setStep(1);
    }
  };

  const canGoNext = useMemo(() => {
    if (step === 1) return newOrderItems.length > 0;
    if (step === 2) {
      if (customerName.trim().length === 0) return false;
      if (paymentTiming === 'partial') {
        return (
          typeof parsedInitialPayment === 'number' &&
          Number.isFinite(parsedInitialPayment) &&
          parsedInitialPayment > 0 &&
          parsedInitialPayment < newOrderTotal
        );
      }
      return true;
    }
    return true;
  }, [step, newOrderItems.length, customerName, paymentTiming, parsedInitialPayment, newOrderTotal]);

  const goToNextStep = () => {
    if (!canGoNext) {
      if (step === 2 && paymentTiming === 'partial') {
        toast({
          variant: 'destructive',
          title: 'Valor do sinal inválido',
          description: 'Informe um valor maior que zero e menor que o total do pedido.',
        });
      }
      return;
    }
    if (step === 1) setStep(2);
    if (step === 2) setStep(3);
  };

  const goToPreviousStep = () => {
    if (step === 3) setStep(2);
    if (step === 2) setStep(1);
  };

  const handleSetHalfDeposit = () => {
    const half = Math.round((newOrderTotal / 2) * 100) / 100;
    setInitialPaymentInput(half.toFixed(2));
  };

  const handleCreateOrder = async () => {
    if (!user) return;

    if (paymentTiming === 'partial') {
      if (
        typeof parsedInitialPayment !== 'number' ||
        !Number.isFinite(parsedInitialPayment) ||
        parsedInitialPayment <= 0 ||
        parsedInitialPayment >= newOrderTotal
      ) {
        toast({
          variant: 'destructive',
          title: 'Valor do sinal inválido',
          description: 'Informe um valor maior que zero e menor que o total do pedido.',
        });
        return;
      }
    }

    let deliveryIso: string | null = null;
    if (deliveryDate.trim()) {
      const parsedDate = new Date(deliveryDate);
      if (Number.isNaN(parsedDate.getTime())) {
        toast({
          variant: 'destructive',
          title: 'Data de entrega inválida',
          description: 'Verifique a data e hora selecionadas.',
        });
        return;
      }
      deliveryIso = parsedDate.toISOString();
    }

    const parsed = orderSchema.safeParse({
      customerName,
      paymentMethod,
      notes,
      deliveryDate: deliveryIso ?? '',
      initialPayment:
        paymentTiming === 'auto_full' ? undefined : (parsedInitialPayment as number),
      items: newOrderItems,
    });
    if (!parsed.success) {
      toast({
        variant: 'destructive',
        title: 'Dados inválidos',
        description: getZodErrorMessage(parsed.error),
      });
      return;
    }

    setIsProcessingOrder(true);
    try {
      const result = await addOrder({
        userId: user.uid,
        tenantId,
        customerName: parsed.data.customerName,
        paymentMethod: parsed.data.paymentMethod,
        total: newOrderTotal,
        items: parsed.data.items,
        notes: parsed.data.notes,
        deliveryDate: deliveryIso,
        initialPayment:
          paymentTiming === 'auto_full' ? null : (parsed.data.initialPayment ?? 0),
      });

      toast({
        title:
          result.payment_status === 'partial'
            ? 'Encomenda com sinal registrada'
            : result.payment_status === 'pending'
              ? 'Encomenda registrada'
              : 'Pedido criado',
        description:
          result.payment_status === 'partial'
            ? `Sinal de ${formatBRL(result.paid_amount)} lançado no caixa. Restante: ${formatBRL(
                Math.max(0, result.total - result.paid_amount)
              )}.`
            : result.payment_status === 'pending'
              ? 'Pedido salvo como a receber. Quando receber, clique em "Receber no caixa".'
              : 'Venda registrada e lançada no caixa.',
      });
      resetAndClose();
    } catch (e: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao criar pedido',
        description: e.message,
      });
      setIsProcessingOrder(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
      <DialogTrigger asChild>
        <Button className="tap-target">
          <PlusCircle className="mr-2 h-4 w-4" />
          Novo Pedido
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-5xl max-h-[92dvh] overflow-hidden p-0">
        <DialogHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
          <DialogTitle>Criar Novo Pedido</DialogTitle>
        </DialogHeader>

        <div className="px-4 sm:px-6">
          <div className="grid grid-cols-3 gap-2 py-2">
            {[
              { id: 1, label: 'Itens' },
              { id: 2, label: 'Cliente & Entrega' },
              { id: 3, label: 'Confirmar' },
            ].map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <div
                  className={cn(
                    'h-6 w-6 rounded-full text-xs font-semibold flex items-center justify-center border shrink-0',
                    step >= item.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'text-muted-foreground'
                  )}
                >
                  {item.id}
                </div>
                <span
                  className={cn(
                    'text-xs sm:text-sm truncate',
                    step >= item.id ? 'font-medium' : 'text-muted-foreground'
                  )}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto px-4 pb-4 sm:px-6">
          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 py-4">
              <div className="flex flex-col gap-4">
                <Label>Itens do Pedido</Label>
                <ScrollArea className="h-64 border rounded-md p-2">
                  {newOrderItems.length > 0 ? (
                    newOrderItems.map((item) => (
                      <div key={item.productId} className="flex items-center gap-2 mb-2">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 tap-target"
                            onClick={() => decrementQuantity(item.productId)}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            value={item.quantity}
                            onChange={(e) =>
                              updateQuantity(item.productId, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-14 h-9 text-center"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 tap-target"
                            onClick={() => incrementQuantity(item.productId)}
                          >
                            <PlusCircle className="h-4 w-4" />
                          </Button>
                        </div>
                        <span className="flex-1 truncate text-sm">{item.productName}</span>
                        <span className="text-sm font-medium">
                          {formatBRL(item.price * item.quantity)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 tap-target"
                          onClick={() => updateQuantity(item.productId, 0)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-center text-muted-foreground py-16">
                      Adicione produtos da lista ao lado.
                    </p>
                  )}
                </ScrollArea>
                <div className="flex justify-between items-center font-bold text-lg border-t pt-4">
                  <span>Total</span>
                  <span>{formatBRL(newOrderTotal)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="new-order-product-search">Buscar Produtos</Label>
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="new-order-product-search"
                      name="new-order-product-search"
                      placeholder="Buscar produto..."
                      className="pl-8"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
                <ScrollArea className="h-64 border rounded-md">
                  <table className="w-full">
                    <tbody>
                      {filteredProducts.map((product) => (
                        <tr
                          key={product.id}
                          onClick={() => addProductToOrder(product)}
                          className="cursor-pointer hover:bg-muted"
                        >
                          <td className="p-3">{product.name}</td>
                          <td className="p-3 text-right text-sm text-muted-foreground">
                            {formatBRL(product.price)}
                          </td>
                          <td className="p-3 text-right w-10">
                            <PlusCircle className="h-4 w-4 text-muted-foreground inline-block" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollArea>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="customer-name">Nome do Cliente</Label>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0 text-xs"
                    onClick={() => setCustomerName('Cliente Balcão')}
                  >
                    Cliente Balcão
                  </Button>
                </div>
                <Input
                  id="customer-name"
                  name="customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nome do cliente"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="payment-method">Forma de Pagamento</Label>
                <Select
                  name="payment-method"
                  value={paymentMethod}
                  onValueChange={setPaymentMethod}
                >
                  <SelectTrigger id="payment-method" className="tap-target">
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

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="delivery-date" className="flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
                    Data/hora de entrega ou retirada (opcional)
                  </Label>
                  {deliveryDate && (
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-xs"
                      onClick={() => setDeliveryDate('')}
                    >
                      <X className="mr-0.5 h-3 w-3" />
                      Limpar (venda na hora)
                    </Button>
                  )}
                </div>
                <Input
                  id="delivery-date"
                  name="delivery-date"
                  type="datetime-local"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="payment-timing">Recebimento agora</Label>
                <Select
                  value={paymentTiming}
                  onValueChange={(value) => setPaymentTiming(value as PaymentTiming)}
                >
                  <SelectTrigger id="payment-timing" className="tap-target">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto_full">Receber tudo agora (se caixa aberto)</SelectItem>
                    <SelectItem value="partial">Registrar sinal / entrada parcial</SelectItem>
                    <SelectItem value="later">Pagar na entrega / depois</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {paymentTiming === 'partial' && (
                <div className="grid gap-2 md:col-span-2 rounded-lg border bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="initial-payment">
                      Valor do sinal recebido agora (Total: {formatBRL(newOrderTotal)})
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={handleSetHalfDeposit}
                    >
                      Sugerir 50%
                    </Button>
                  </div>
                  <Input
                    id="initial-payment"
                    name="initial-payment"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Ex.: 50.00"
                    value={initialPaymentInput}
                    onChange={(e) => setInitialPaymentInput(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Pago agora: <strong>{formatBRL(previewPaidNow)}</strong> · Restante na entrega:{' '}
                    <strong>{formatBRL(previewRemaining)}</strong> (requer caixa aberto).
                  </p>
                </div>
              )}

              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="order-notes">Observações / Detalhes da encomenda (opcional)</Label>
                <Textarea
                  id="order-notes"
                  name="order-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: Massa de chocolate, sem lactose, topo dourado..."
                  rows={2}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="py-4 space-y-4">
              <Alert>
                <AlertDescription>
                  {paymentTiming === 'partial' ? (
                    <>
                      O sinal de <strong>{formatBRL(previewPaidNow)}</strong> será lançado no caixa aberto agora e o
                      saldo restante de <strong>{formatBRL(previewRemaining)}</strong> ficará pendente para quitar na
                      entrega.
                    </>
                  ) : paymentTiming === 'later' ? (
                    <>
                      Este pedido será salvo como <strong>pendente de pagamento</strong> (sem lançar no caixa agora).
                      Quando receber, clique em <strong>Receber no caixa</strong> no PDV.
                    </>
                  ) : (
                    <>
                      Se houver <strong>caixa aberto</strong>, o valor total será lançado como entrada de venda agora. Se
                      o caixa estiver fechado, será salvo como <strong>encomenda pendente</strong> para receber depois.
                    </>
                  )}
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-md border p-3">
                  <p className="text-sm text-muted-foreground">Cliente</p>
                  <p className="font-medium">{customerName}</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-sm text-muted-foreground">Forma de pagamento</p>
                  <p className="font-medium">{paymentMethod}</p>
                </div>
                {formattedDeliveryPreview && (
                  <div className="rounded-md border p-3 sm:col-span-2">
                    <p className="text-sm text-muted-foreground">Entrega / Retirada</p>
                    <p className="font-medium flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-primary" />
                      {formattedDeliveryPreview}
                    </p>
                  </div>
                )}
              </div>

              {notes.trim() && (
                <div className="rounded-md border p-3">
                  <p className="text-sm text-muted-foreground">Observações</p>
                  <p className="text-sm">{notes}</p>
                </div>
              )}

              <div className="rounded-md border p-3">
                <p className="text-sm text-muted-foreground">Itens ({newOrderItems.length})</p>
                <div className="mt-2 space-y-2">
                  {newOrderItems.map((item) => (
                    <div key={item.productId} className="flex items-center justify-between text-sm">
                      <span className="truncate pr-2">
                        {item.quantity}x {item.productName}
                      </span>
                      <span className="font-medium">{formatBRL(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                <Separator className="my-3" />
                <div className="space-y-1 text-sm">
                  <div className="flex items-center justify-between font-semibold text-base">
                    <span>Total</span>
                    <span>{formatBRL(newOrderTotal)}</span>
                  </div>
                  {paymentTiming === 'partial' && (
                    <>
                      <div className="flex items-center justify-between text-emerald-700">
                        <span>Pago agora (sinal)</span>
                        <span>{formatBRL(previewPaidNow)}</span>
                      </div>
                      <div className="flex items-center justify-between text-amber-700 font-medium">
                        <span>Restante na entrega</span>
                        <span>{formatBRL(previewRemaining)}</span>
                      </div>
                    </>
                  )}
                  {paymentTiming === 'later' && (
                    <div className="flex items-center justify-between text-amber-700 font-medium">
                      <span>A receber depois</span>
                      <span>{formatBRL(newOrderTotal)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t px-4 py-3 sm:px-6 flex-col sm:flex-row">
          <DialogClose asChild>
            <Button className="w-full sm:w-auto tap-target" variant="outline" disabled={isProcessingOrder}>
              Cancelar
            </Button>
          </DialogClose>

          {step > 1 && (
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto tap-target"
              onClick={goToPreviousStep}
              disabled={isProcessingOrder}
            >
              Voltar
            </Button>
          )}

          {step < 3 && (
            <Button
              type="button"
              className="w-full sm:w-auto tap-target"
              onClick={goToNextStep}
              disabled={!canGoNext || isProcessingOrder}
            >
              Próximo
            </Button>
          )}

          {step === 3 && (
            <Button
              className="w-full sm:w-auto tap-target"
              onClick={handleCreateOrder}
              disabled={newOrderItems.length === 0 || isProcessingOrder}
            >
              {isProcessingOrder && <Loader className="mr-2 h-4 w-4 animate-spin" />}
              {isProcessingOrder ? 'Finalizando...' : 'Finalizar Pedido'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
