"use client";

import { useMemo, useState } from "react";
import { PlusCircle, RotateCcw, Search, Trash2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product, Supply } from "@/types";

type PriceSimulatorTabProps = {
  supplies: Supply[];
  products: Product[];
};

type SimulatedItem = {
  supply: Supply;
  quantity: number;
};

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function getUnitInfo(supply: Supply) {
  if (supply.unit === "kg") return { displayUnit: "g", costPerUnit: supply.costPerUnit / 1000 };
  if (supply.unit === "L") return { displayUnit: "ml", costPerUnit: supply.costPerUnit / 1000 };
  return { displayUnit: supply.unit, costPerUnit: supply.costPerUnit };
}

export function PriceSimulatorTab({ supplies, products }: PriceSimulatorTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [items, setItems] = useState<SimulatedItem[]>([]);
  const [markup, setMarkup] = useState(150);

  const [selectedProductId, setSelectedProductId] = useState<string>("custom");
  const [simPrice, setSimPrice] = useState("45");
  const [simCost, setSimCost] = useState("15");
  const [simCostDelta, setSimCostDelta] = useState("10");

  const activeSupplies = useMemo(
    () => supplies.filter((s) => s.isActive !== false),
    [supplies]
  );

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive !== false),
    [products]
  );

  const filteredSupplies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return activeSupplies.slice(0, 30);
    return activeSupplies.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 30);
  }, [activeSupplies, searchTerm]);

  const addItem = (supply: Supply) => {
    setItems((prev) => {
      if (prev.some((i) => i.supply.id === supply.id)) return prev;
      return [...prev, { supply, quantity: 0 }];
    });
  };

  const updateQty = (supplyId: string, qty: number) => {
    setItems((prev) =>
      prev.map((i) => (i.supply.id === supplyId ? { ...i, quantity: Math.max(0, qty) } : i))
    );
  };

  const removeItem = (supplyId: string) => {
    setItems((prev) => prev.filter((i) => i.supply.id !== supplyId));
  };

  const recipeTotals = useMemo(() => {
    const totalCost = items.reduce((sum, item) => {
      const { costPerUnit } = getUnitInfo(item.supply);
      return sum + item.quantity * costPerUnit;
    }, 0);
    const suggestedPrice = totalCost * (1 + Math.max(0, markup) / 100);
    const profit = suggestedPrice - totalCost;
    const margin = suggestedPrice > 0 ? (profit / suggestedPrice) * 100 : 0;
    return { totalCost, suggestedPrice, profit, margin };
  }, [items, markup]);

  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId);
    if (productId === "custom") return;
    const product = activeProducts.find((p) => p.id === productId);
    if (!product) return;
    setSimPrice(String(product.price || 0));
    setSimCost(String(product.costPrice || 0));
  };

  const adjustmentTotals = useMemo(() => {
    const price = Number(simPrice.replace(",", ".")) || 0;
    const cost = Number(simCost.replace(",", ".")) || 0;
    const delta = Number(simCostDelta.replace(",", ".")) || 0;
    const projectedCost = cost * (1 + delta / 100);
    const currentMargin = price > 0 ? ((price - cost) / price) * 100 : 0;
    const projectedMargin = price > 0 ? ((price - projectedCost) / price) * 100 : 0;
    const targetPrice =
      currentMargin < 100 && currentMargin >= 0 && projectedCost > 0
        ? projectedCost / (1 - currentMargin / 100)
        : price;
    return { currentMargin, projectedCost, projectedMargin, targetPrice };
  }, [simPrice, simCost, simCostDelta]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Simulador com Insumos</CardTitle>
          <CardDescription>
            Monte uma combinação rápida para estimar custo e preço sem criar produto ou pedido.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar insumo para adicionar..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <ScrollArea className="h-44 rounded-md border p-2">
            {filteredSupplies.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                Nenhum insumo encontrado.
              </p>
            ) : (
              <div className="space-y-1">
                {filteredSupplies.map((supply) => {
                  const alreadyAdded = items.some((i) => i.supply.id === supply.id);
                  const { displayUnit, costPerUnit } = getUnitInfo(supply);
                  return (
                    <div
                      key={supply.id}
                      className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted/60"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-sm font-medium">{supply.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatBRL(costPerUnit)} / {displayUnit}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={alreadyAdded}
                        onClick={() => addItem(supply)}
                      >
                        <PlusCircle className="mr-1 h-3.5 w-3.5" />
                        {alreadyAdded ? "Adicionado" : "Usar"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          {items.length > 0 && (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Insumo</TableHead>
                    <TableHead>Qtd.</TableHead>
                    <TableHead>Subtotal</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const { displayUnit, costPerUnit } = getUnitInfo(item.supply);
                    return (
                      <TableRow key={item.supply.id}>
                        <TableCell className="text-sm font-medium">{item.supply.name}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              className="h-8 w-20"
                              value={item.quantity || ""}
                              onChange={(e) =>
                                updateQty(item.supply.id, parseFloat(e.target.value) || 0)
                              }
                            />
                            <span className="text-xs text-muted-foreground">{displayUnit}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {formatBRL(item.quantity * costPerUnit)}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => removeItem(item.supply.id)}
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="grid gap-1.5 w-36">
              <Label htmlFor="sim-markup">Markup (%)</Label>
              <Input
                id="sim-markup"
                type="number"
                min="0"
                value={markup}
                onChange={(e) => setMarkup(parseFloat(e.target.value) || 0)}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={items.length === 0}
              onClick={() => setItems([])}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Limpar simulação
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-lg border bg-muted/30 p-3">
            <div>
              <p className="text-xs text-muted-foreground">Custo Total</p>
              <p className="font-bold">{formatBRL(recipeTotals.totalCost)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Preço Sugerido</p>
              <p className="font-bold text-primary">{formatBRL(recipeTotals.suggestedPrice)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Lucro</p>
              <p className="font-bold text-emerald-600">{formatBRL(recipeTotals.profit)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Margem</p>
              <p className="font-bold">{recipeTotals.margin.toFixed(1)}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="h-5 w-5 text-primary" />
            Simulador de Reajuste de Custo
          </CardTitle>
          <CardDescription>
            Veja como um aumento no preço dos ingredientes afeta sua margem e qual seria o novo preço ideal.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="sim-product">Produto (opcional)</Label>
            <Select value={selectedProductId} onValueChange={handleSelectProduct}>
              <SelectTrigger id="sim-product">
                <SelectValue placeholder="Escolha um produto ou simule manualmente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="custom">Preencher manualmente</SelectItem>
                {activeProducts.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name} ({formatBRL(product.price)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="sim-price">Preço atual (R$)</Label>
              <Input
                id="sim-price"
                inputMode="decimal"
                value={simPrice}
                onChange={(e) => {
                  setSelectedProductId("custom");
                  setSimPrice(e.target.value);
                }}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sim-cost">Custo atual (R$)</Label>
              <Input
                id="sim-cost"
                inputMode="decimal"
                value={simCost}
                onChange={(e) => {
                  setSelectedProductId("custom");
                  setSimCost(e.target.value);
                }}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sim-delta">Aumento de custo (%)</Label>
              <Input
                id="sim-delta"
                inputMode="decimal"
                value={simCostDelta}
                onChange={(e) => setSimCostDelta(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Margem atual</p>
              <p className="text-xl font-bold">{adjustmentTotals.currentMargin.toFixed(1)}%</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Custo projetado</p>
              <p className="text-xl font-bold">{formatBRL(adjustmentTotals.projectedCost)}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Margem projetada</p>
              <p className="text-xl font-bold text-amber-600">
                {adjustmentTotals.projectedMargin.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-3">
              <p className="text-xs text-muted-foreground">Preço p/ manter margem</p>
              <p className="text-xl font-bold text-primary">
                {formatBRL(adjustmentTotals.targetPrice)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
