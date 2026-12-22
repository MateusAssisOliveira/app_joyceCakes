"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChefHat, Loader } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { getZodErrorMessage, productionSchema } from "@/lib/schemas";
import { registerProduction } from "@/services";
import type { Product, Supply, TechnicalSheet } from "@/types";

type RegisterProductionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  supplies: Supply[];
  sheets: TechnicalSheet[];
  tenantId: string | null;
  autoDeductDefault: boolean;
};

export function RegisterProductionDialog({
  open,
  onOpenChange,
  product,
  supplies,
  sheets,
  tenantId,
  autoDeductDefault,
}: RegisterProductionDialogProps) {
  const { toast } = useToast();
  const [quantityInput, setQuantityInput] = useState("1");
  const [note, setNote] = useState("");
  const [deductSupplies, setDeductSupplies] = useState(autoDeductDefault);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setQuantityInput("1");
      setNote("");
      setDeductSupplies(autoDeductDefault);
    }
  }, [open, autoDeductDefault]);

  const quantity = Math.max(0, Math.floor(Number(quantityInput.replace(",", ".")) || 0));

  const supplyPreview = useMemo(() => {
    if (!product || !deductSupplies || quantity <= 0 || !product.components?.length) {
      return [];
    }

    const neededBaseById = new Map<string, number>();

    for (const comp of product.components) {
      if (comp.quantity <= 0) continue;
      if (comp.componentType === "supply" || comp.componentType === "packaging") {
        neededBaseById.set(
          comp.componentId,
          (neededBaseById.get(comp.componentId) || 0) + comp.quantity * quantity
        );
      } else if (comp.componentType === "sheet") {
        const sheet = sheets.find((s) => s.id === comp.componentId);
        if (!sheet?.components?.length) continue;
        const yieldQty =
          sheet.yield_quantity && sheet.yield_quantity > 0
            ? sheet.yield_quantity
            : parseFloat((sheet.yield || "").replace(/[^0-9,.]/g, "").replace(",", "."));
        if (!Number.isFinite(yieldQty) || yieldQty <= 0) continue;
        const ratio =
          ((comp.quantity * quantity) / yieldQty) * (1 + Math.max(0, sheet.lossFactor || 0) / 100);
        for (const sc of sheet.components) {
          if (sc.componentType === "supply" || sc.componentType === "packaging") {
            neededBaseById.set(
              sc.componentId,
              (neededBaseById.get(sc.componentId) || 0) + sc.quantity * ratio
            );
          }
        }
      }
    }

    return Array.from(neededBaseById.entries())
      .map(([supplyId, baseQty]) => {
        const supply = supplies.find((s) => s.id === supplyId);
        if (!supply) return null;
        const neededStored =
          supply.unit === "kg" || supply.unit === "L" ? baseQty / 1000 : baseQty;
        return {
          id: supply.id,
          name: supply.name,
          unit: supply.unit,
          needed: neededStored,
          available: Number(supply.stock) || 0,
          isShort: (Number(supply.stock) || 0) < neededStored,
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [product, deductSupplies, quantity, supplies, sheets]);

  const hasShortage = supplyPreview.some((row) => row.isShort);

  const handleConfirm = async () => {
    if (!product || !tenantId) return;
    const rawQty = Number(quantityInput.replace(",", ".").trim());
    const parsed = productionSchema.safeParse({
      quantity: rawQty,
      note,
      deductSupplies,
    });
    if (!parsed.success) {
      toast({
        variant: "destructive",
        title: "Dados inválidos",
        description: getZodErrorMessage(parsed.error),
      });
      return;
    }

    setIsSaving(true);
    try {
      const result = await registerProduction(product.id, parsed.data.quantity, {
        note: parsed.data.note,
        deductSupplies: parsed.data.deductSupplies,
        tenantId,
      });
      toast({
        title: "Produção registrada",
        description: result.auto_deduct_applied
          ? `Novo estoque de "${product.name}": ${result.new_stock}. ${result.deducted_supplies_count} insumo(s) baixado(s).`
          : `Novo estoque de "${product.name}": ${result.new_stock}.`,
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao registrar produção",
        description: error.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!product) return null;

  return (
    <Dialog open={open} onOpenChange={(next) => !isSaving && onOpenChange(next)}>
      <DialogContent className="w-[95vw] max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" />
            Registrar Produção
          </DialogTitle>
          <DialogDescription>
            Produto: <strong>{product.name}</strong> (estoque atual: {product.stock_quantity})
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="prod-qty">Quantidade produzida ({product.unit_type || "un"})</Label>
            <Input
              id="prod-qty"
              type="number"
              min="1"
              step="1"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              disabled={isSaving}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="prod-note">Observação (opcional)</Label>
            <Input
              id="prod-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: Fornada da manhã"
              disabled={isSaving}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/30 p-3">
            <div>
              <Label htmlFor="prod-deduct" className="text-sm font-medium">
                Baixar insumos e embalagens automaticamente
              </Label>
              <p className="text-xs text-muted-foreground">
                Padrão definido em{" "}
                <Link href="/admin/settings" className="underline hover:text-foreground">
                  Empresa & Equipe
                </Link>
                .
              </p>
            </div>
            <Switch
              id="prod-deduct"
              checked={deductSupplies}
              onCheckedChange={setDeductSupplies}
              disabled={isSaving}
            />
          </div>

          {deductSupplies && supplyPreview.length > 0 && (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Consumo previsto de insumos
              </p>
              <div className="max-h-40 space-y-1.5 overflow-y-auto text-sm">
                {supplyPreview.map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{row.name}</span>
                    <span className={row.isShort ? "font-semibold text-destructive" : "text-muted-foreground"}>
                      {row.needed.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} /{" "}
                      {row.available.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} {row.unit}
                    </span>
                  </div>
                ))}
              </div>
              {hasShortage && (
                <Alert variant="destructive" className="py-2">
                  <AlertDescription className="text-xs">
                    Um ou mais insumos não têm saldo suficiente para esta produção.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isSaving || quantity <= 0 || (deductSupplies && hasShortage)}
          >
            {isSaving && <Loader className="mr-2 h-4 w-4 animate-spin" />}
            Confirmar produção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
