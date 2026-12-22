"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { FlaskConical, Loader, Package, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { toDate } from "@/lib/timestamp-utils";
import { cn } from "@/lib/utils";
import type { Supply } from "@/types";

type SupplyReportTabProps = {
  supplies: Supply[];
  isLoading: boolean;
};

const PACKAGING_KEYWORDS = [
  "embal",
  "caixa",
  "pote",
  "bandeja",
  "tampa",
  "saco",
  "sacola",
  "frasco",
  "garrafa",
  "forma",
  "papel",
  "adesivo",
  "fita",
  "tag",
  "copo",
  "colher",
  "prato",
];

function resolveSupplyType(supply: Supply): "ingredient" | "packaging" {
  if (supply.type === "packaging" || supply.type === "ingredient") {
    return supply.type;
  }
  const haystack = [supply.name, supply.category, supply.sku, supply.purchaseFormat]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return PACKAGING_KEYWORDS.some((kw) => haystack.includes(kw)) ? "packaging" : "ingredient";
}

export function SupplyReportTab({ supplies, isLoading }: SupplyReportTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"active" | "archived" | "all">("all");
  const [typeFilter, setTypeFilter] = useState<"ingredient" | "packaging" | "all">("all");

  const filteredSupplies = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return supplies.filter((s) => {
      const isItemActive = s.isActive !== false;
      const matchesView =
        viewMode === "all" || (viewMode === "active" ? isItemActive : !isItemActive);
      const matchesType = typeFilter === "all" || resolveSupplyType(s) === typeFilter;
      const matchesSearch =
        !query ||
        s.name.toLowerCase().includes(query) ||
        (s.brand && s.brand.toLowerCase().includes(query)) ||
        (s.sku && s.sku.toLowerCase().includes(query)) ||
        (s.supplier && s.supplier.toLowerCase().includes(query));
      return matchesView && matchesType && matchesSearch;
    });
  }, [supplies, searchTerm, viewMode, typeFilter]);

  const totalInventoryValue = useMemo(() => {
    return filteredSupplies.reduce(
      (sum, s) => sum + (Number(s.stock) || 0) * (Number(s.costPerUnit) || 0),
      0
    );
  }, [filteredSupplies]);

  const lowStockCount = useMemo(() => {
    return filteredSupplies.filter(
      (s) => s.isActive !== false && (Number(s.minStock) || 0) > 0 && (Number(s.stock) || 0) <= (Number(s.minStock) || 0)
    ).length;
  }, [filteredSupplies]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Itens filtrados</p>
          <p className="text-xl font-bold">{filteredSupplies.length}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Abaixo do mínimo</p>
          <p className={cn("text-xl font-bold", lowStockCount > 0 && "text-amber-600")}>
            {lowStockCount}
          </p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Valor estimado em estoque</p>
          <p className="text-xl font-bold">
            {totalInventoryValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            id="report-search"
            name="report-search"
            placeholder="Buscar nome, marca, SKU ou fornecedor..."
            className="pl-8 w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Select
          name="report-type-filter"
          value={typeFilter}
          onValueChange={(value) => setTypeFilter(value as "ingredient" | "packaging" | "all")}
        >
          <SelectTrigger id="report-type-filter" className="w-full">
            <SelectValue placeholder="Filtrar por tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Tipos</SelectItem>
            <SelectItem value="ingredient">Ingredientes</SelectItem>
            <SelectItem value="packaging">Embalagens</SelectItem>
          </SelectContent>
        </Select>
        <Select
          name="report-view-mode"
          value={viewMode}
          onValueChange={(value) => setViewMode(value as "active" | "archived" | "all")}
        >
          <SelectTrigger id="report-view-mode" className="w-full">
            <SelectValue placeholder="Filtrar por status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="active">Ver Ativos</SelectItem>
            <SelectItem value="archived">Ver Arquivados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filteredSupplies.map((supply) => {
              const purchaseDate = toDate(supply.lastPurchaseDate);
              const resolvedType = resolveSupplyType(supply);
              return (
                <div key={supply.id} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{supply.name}</p>
                    <Badge
                      variant={supply.isActive !== false ? "default" : "outline"}
                      className={cn(
                        "text-xs",
                        supply.isActive !== false && "bg-emerald-500 hover:bg-emerald-600"
                      )}
                    >
                      {supply.isActive !== false ? "Ativo" : "Arquivado"}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <Badge variant="outline" className="flex w-fit items-center gap-1.5 font-normal">
                      {resolvedType === "packaging" ? (
                        <Package className="h-3 w-3" />
                      ) : (
                        <FlaskConical className="h-3 w-3" />
                      )}
                      {resolvedType === "packaging" ? "Embalagem" : "Ingrediente"}
                    </Badge>
                    <Badge
                      variant={
                        supply.minStock > 0 && supply.stock <= supply.minStock
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {supply.stock} {supply.unit}
                    </Badge>
                  </div>
                  <div className="mt-2 space-y-1 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Custo/Un.</span>
                      <span>
                        {supply.costPerUnit.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Fornecedor</span>
                      <span>{supply.supplier || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Última compra</span>
                      <span>{purchaseDate ? format(purchaseDate, "dd/MM/yy") : "N/A"}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredSupplies.length === 0 && (
              <div className="flex h-24 items-center justify-center rounded-lg border text-center text-sm text-muted-foreground">
                Nenhum item encontrado para os filtros aplicados.
              </div>
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Estoque</TableHead>
                  <TableHead>Custo/Un.</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Última Compra</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSupplies.map((supply) => {
                  const purchaseDate = toDate(supply.lastPurchaseDate);
                  const resolvedType = resolveSupplyType(supply);
                  return (
                    <TableRow key={supply.id}>
                      <TableCell className="font-medium">{supply.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="flex w-fit items-center gap-1.5 font-normal">
                          {resolvedType === "packaging" ? (
                            <Package className="h-3 w-3" />
                          ) : (
                            <FlaskConical className="h-3 w-3" />
                          )}
                          {resolvedType === "packaging" ? "Embalagem" : "Ingrediente"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            supply.minStock > 0 && supply.stock <= supply.minStock
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {supply.stock} {supply.unit}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {supply.costPerUnit.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </TableCell>
                      <TableCell>{supply.supplier || "N/A"}</TableCell>
                      <TableCell>
                        {purchaseDate ? format(purchaseDate, "dd/MM/yy") : "N/A"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={supply.isActive !== false ? "default" : "outline"}
                          className={cn(
                            "text-xs",
                            supply.isActive !== false && "bg-emerald-500 hover:bg-emerald-600"
                          )}
                        >
                          {supply.isActive !== false ? "Ativo" : "Arquivado"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filteredSupplies.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      Nenhum item encontrado para os filtros aplicados.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
