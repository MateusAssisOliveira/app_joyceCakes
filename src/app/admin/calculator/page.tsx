
'use client';

import { Suspense } from 'react';
import { CalculatorClient } from "./calculator-client";
import { useSupabaseCollection } from '@/supabase';
import type { Supply } from '@/types';
import { Loader } from 'lucide-react';
import { useActiveTenant } from '@/hooks/use-active-tenant';

function SuppliesDataLoader() {
  const { activeTenantId } = useActiveTenant();

  const { data: supplies, isLoading, error } = useSupabaseCollection<Supply>("supplies", {
    enabled: Boolean(activeTenantId),
    filters: activeTenantId ? [{ column: "tenantId", value: activeTenantId }] : [],
  });

  if (isLoading) {
    return (
       <div className="flex flex-1 items-center justify-center">
          <Loader className="h-8 w-8 animate-spin text-primary" />
        </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center text-destructive">
        <p>Erro ao carregar insumos: {error.message}</p>
      </div>
    )
  }

  return <CalculatorClient supplies={supplies || []} />;
}

export default function AdminCalculatorPage() {
  return (
    <div className="w-full flex flex-col gap-6">
      <div className="glass-panel p-5 md:p-6">
        <h2 className="font-headline text-2xl font-bold tracking-tight">Calculadora de Custos</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Simule preco, margem e custos antes de ajustar o catalogo.
        </p>
      </div>
       <Suspense fallback={
        <div className="flex flex-1 items-center justify-center">
          <Loader className="h-8 w-8 animate-spin text-primary" />
        </div>
      }>
        <SuppliesDataLoader />
      </Suspense>
    </div>
  );
}
