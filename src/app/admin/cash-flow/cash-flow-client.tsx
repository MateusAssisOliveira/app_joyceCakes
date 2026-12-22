'use client';

import { useMemo } from 'react';
import { useCurrentUser, useSupabaseCollection, useSupabaseDocument } from '@/supabase';
import type { CashRegister, FinancialMovement, Order, Product } from '@/types';
import { OpenCashRegisterDialog } from '@/components/admin/cash-flow/open-cash-register-dialog';
import { AddMovementDialog } from '@/components/admin/cash-flow/add-movement-dialog';
import { CashFlowHeader } from '@/components/admin/cash-flow/cash-flow-header';
import { CashFlowMetrics } from '@/components/admin/cash-flow/cash-flow-metrics';
import { RecentMovementsTable } from '@/components/admin/cash-flow/recent-movements-table';
import { DreTab } from '@/components/admin/cash-flow/dre-tab';
import { Loader } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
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

  const { data: allMovements, isLoading: areMovementsLoading } = useSupabaseCollection<FinancialMovement>(
    'financial_movements',
    {
      enabled: Boolean(tenantId),
      filters: tenantId ? [{ column: 'tenantId', value: tenantId }] : [],
      orderBy: { column: 'movementDate', ascending: false },
    }
  );

  const { data: orders, isLoading: areOrdersLoading } = useSupabaseCollection<Order>('orders', {
    enabled: Boolean(tenantId),
    filters: tenantId ? [{ column: 'tenantId', value: tenantId }] : [],
    orderBy: { column: 'createdAt', ascending: false },
  });

  const { data: products, isLoading: areProductsLoading } = useSupabaseCollection<Product>(
    'products',
    {
      enabled: Boolean(tenantId),
      filters: tenantId ? [{ column: 'tenantId', value: tenantId }] : [],
    }
  );

  const registerMovements = useMemo(() => {
    if (!activeCashRegister || !allMovements) return [];
    return allMovements.filter((m) => m.cashRegisterId === activeCashRegister.id);
  }, [activeCashRegister, allMovements]);

  const metrics = useMemo(() => {
    if (!activeCashRegister) {
      return {
        initialBalance: 0,
        totalIncome: 0,
        totalExpenses: 0,
        finalBalance: 0,
      };
    }

    const totalIncome = registerMovements
      .filter((m) => m.type === 'income')
      .reduce((acc, m) => acc + m.amount, 0);

    const totalExpenses = registerMovements
      .filter((m) => m.type === 'expense')
      .reduce((acc, m) => acc + m.amount, 0);

    const finalBalance = activeCashRegister.initialBalance + totalIncome - totalExpenses;

    return {
      initialBalance: activeCashRegister.initialBalance,
      totalIncome,
      totalExpenses,
      finalBalance,
    };
  }, [activeCashRegister, registerMovements]);

  if (isProfileLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Carregando perfil...</p>
      </div>
    );
  }

  const activeProducts = products?.filter((p) => p.isActive !== false) || [];
  const isCashOpen = Boolean(activeCashRegister);

  return (
    <Tabs defaultValue="cash-register" className="w-full flex flex-col gap-4 sm:gap-6">
      <TabsList className="grid w-full sm:max-w-md grid-cols-2">
        <TabsTrigger value="cash-register" className="flex items-center gap-2">
          <span>Caixa do Dia</span>
          {!isRegisterLoading && (
            <Badge
              variant={isCashOpen ? 'default' : 'secondary'}
              className="text-[10px] px-1.5 py-0"
            >
              {isCashOpen ? 'Aberto' : 'Fechado'}
            </Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="dre">Resultado (DRE)</TabsTrigger>
      </TabsList>

      <TabsContent value="cash-register" className="mt-0 flex flex-col gap-4 sm:gap-6">
        {!activeCashRegister && !isRegisterLoading ? (
          <div className="flex flex-1 items-center justify-center py-6">
            <OpenCashRegisterDialog user={user} />
          </div>
        ) : isRegisterLoading || areMovementsLoading || areProductsLoading ? (
          <div className="flex flex-1 items-center justify-center py-16">
            <Loader className="h-8 w-8 animate-spin text-primary" />
            <p className="ml-2 text-muted-foreground">Carregando dados do caixa...</p>
          </div>
        ) : !activeCashRegister ? (
          <div className="flex flex-1 items-center justify-center py-16">
            <p className="text-muted-foreground">Não foi possível carregar os dados do caixa.</p>
          </div>
        ) : (
          <>
            <CashFlowHeader register={activeCashRegister} finalBalance={metrics.finalBalance} />
            <CashFlowMetrics metrics={metrics} />
            <Card>
              <CardContent className="px-3 pb-3 pt-4 sm:px-6 sm:pb-6 sm:pt-6">
                <div className="mb-4 flex justify-stretch sm:justify-end">
                  <AddMovementDialog cashRegister={activeCashRegister} products={activeProducts} />
                </div>
                <RecentMovementsTable movements={registerMovements} />
              </CardContent>
            </Card>
          </>
        )}
      </TabsContent>

      <TabsContent value="dre" className="mt-0">
        <DreTab
          orders={orders || []}
          movements={allMovements || []}
          isLoading={areOrdersLoading || areMovementsLoading}
        />
      </TabsContent>
    </Tabs>
  );
}
