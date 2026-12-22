
'use client';

import { useMemo } from 'react';
import { useCurrentUser, useSupabaseCollection, useSupabaseDocument } from '@/supabase';
import type { CashRegister, FinancialMovement, Product } from '@/types';
import { OpenCashRegisterDialog } from '@/components/admin/cash-flow/open-cash-register-dialog';
import { AddMovementDialog } from '@/components/admin/cash-flow/add-movement-dialog';
import { CashFlowHeader } from '@/components/admin/cash-flow/cash-flow-header';
import { CashFlowMetrics } from '@/components/admin/cash-flow/cash-flow-metrics';
import { RecentMovementsTable } from '@/components/admin/cash-flow/recent-movements-table';
import { Loader } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useActiveTenant } from '@/hooks/use-active-tenant';

type ProfileRow = {
  user_id: string;
  active_tenant_id: string | null;
  active_cash_register_id: string | null;
};

export function CashFlowClient() {
  const { user } = useCurrentUser();
  const { activeTenantId } = useActiveTenant();

  const { data: userProfile, isLoading: isProfileLoading } = useSupabaseDocument<ProfileRow>(
    'profiles',
    user?.id,
    {
      idColumn: 'user_id',
      enabled: Boolean(user?.id),
    }
  );
  const tenantId = userProfile?.active_tenant_id || activeTenantId || null;
  const activeCashRegisterId = userProfile?.active_cash_register_id || null;

  const { data: activeCashRegister, isLoading: isRegisterLoading } = useSupabaseDocument<CashRegister>(
    'cash_registers',
    activeCashRegisterId,
    {
      enabled: Boolean(tenantId && activeCashRegisterId),
      filters: tenantId ? [{ column: 'tenantId', value: tenantId }] : [],
    }
  );

  const { data: movements, isLoading: areMovementsLoading } = useSupabaseCollection<FinancialMovement>(
    'financial_movements',
    {
      enabled: Boolean(tenantId && activeCashRegister?.id),
      filters:
        tenantId && activeCashRegister?.id
          ? [
              { column: 'tenantId', value: tenantId },
              { column: 'cashRegisterId', value: activeCashRegister.id },
            ]
          : [],
      orderBy: { column: 'movementDate', ascending: false },
    }
  );

  const { data: products, isLoading: areProductsLoading } = useSupabaseCollection<Product>(
    'products',
    {
      enabled: Boolean(tenantId),
      filters: tenantId ? [{ column: 'tenantId', value: tenantId }] : [],
    }
  );
  
  const metrics = useMemo(() => {
    if (!activeCashRegister || !movements) {
      return {
        initialBalance: activeCashRegister?.initialBalance || 0,
        totalIncome: 0,
        totalExpenses: 0,
        finalBalance: activeCashRegister?.initialBalance || 0,
      };
    }

    const totalIncome = movements
      .filter((m) => m.type === 'income')
      .reduce((acc, m) => acc + m.amount, 0);
    
    const totalExpenses = movements
      .filter((m) => m.type === 'expense')
      .reduce((acc, m) => acc + m.amount, 0);

    const finalBalance = activeCashRegister.initialBalance + totalIncome - totalExpenses;

    return {
      initialBalance: activeCashRegister.initialBalance,
      totalIncome,
      totalExpenses,
      finalBalance,
    };
  }, [activeCashRegister, movements]);

  // A verificação de loading principal é feita no layout
  if (isProfileLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Carregando perfil...</p>
      </div>
    );
  }
  
  // Se não está carregando o perfil, mas não tem caixa ativo, mostra o diálogo para abrir um.
  if (!activeCashRegister && !isRegisterLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <OpenCashRegisterDialog user={user} />
      </div>
    );
  }
  
  // Se tem um caixa, mas está carregando os dados dele ou as movimentações.
  if (isRegisterLoading || areMovementsLoading || areProductsLoading) {
     return (
        <div className="flex flex-1 items-center justify-center">
          <Loader className="h-8 w-8 animate-spin text-primary" />
           <p className="ml-2 text-muted-foreground">Carregando dados do caixa...</p>
        </div>
      );
  }
  
  // Se chegou aqui, mas ainda não tem o caixa (caso raro).
  if (!activeCashRegister) {
      return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-muted-foreground">Não foi possível carregar os dados do caixa.</p>
      </div>
    );
  }

  const activeProducts = products?.filter(p => p.isActive !== false) || [];

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-6">
      <CashFlowHeader register={activeCashRegister} finalBalance={metrics.finalBalance} />
      <CashFlowMetrics metrics={metrics} />
      <Card>
        <CardContent className="px-3 pb-3 pt-4 sm:px-6 sm:pb-6 sm:pt-6">
          <div className="mb-4 flex justify-stretch sm:justify-end">
             <AddMovementDialog cashRegister={activeCashRegister} products={activeProducts} />
          </div>
          <RecentMovementsTable movements={movements || []} />
        </CardContent>
      </Card>
    </div>
  );
}
