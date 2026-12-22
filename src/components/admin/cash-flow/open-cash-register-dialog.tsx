'use client';

import { useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader, Wallet } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { openCashRegister } from '@/services';
import type { AppUser } from '@/supabase';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useActiveTenant } from '@/hooks/use-active-tenant';
import { getZodErrorMessage, openCashRegisterSchema } from '@/lib/schemas';

type OpenCashRegisterDialogProps = {
  user: AppUser | null;
};

export function OpenCashRegisterDialog({ user }: OpenCashRegisterDialogProps) {
  const [initialBalanceInput, setInitialBalanceInput] = useState('0');
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const { activeTenantId } = useActiveTenant();

  const handleOpenRegister = async () => {
    if (!user) {
      toast({ variant: 'destructive', title: 'Erro', description: 'Usuário ou conexão não encontrados.' });
      return;
    }

    const numericValue = Number(initialBalanceInput.replace(',', '.').trim() || '0');
    const parsed = openCashRegisterSchema.safeParse({ initialBalance: numericValue });
    if (!parsed.success) {
      toast({
        variant: 'destructive',
        title: 'Dados inválidos',
        description: getZodErrorMessage(parsed.error),
      });
      return;
    }

    setIsProcessing(true);
    try {
      await openCashRegister(user.uid, parsed.data.initialBalance, activeTenantId || undefined);
      toast({ title: 'Caixa aberto', description: 'Você já pode registrar movimentações.' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao abrir caixa', description: error.message });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" />
          Abrir caixa
        </CardTitle>
        <CardDescription>
          O caixa do dia está fechado. Informe o valor inicial de troco para iniciar as movimentações.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Alert>
          <AlertDescription>
            Esta ação define o <strong>saldo inicial do caixa</strong>. Não altera o custo técnico de receitas/produtos.
            Você ainda pode consultar a aba <strong>Resultado (DRE)</strong> mesmo com o caixa fechado.
          </AlertDescription>
        </Alert>
        <div className="grid gap-2">
          <Label htmlFor="initial-balance">Valor inicial (troco)</Label>
          <Input
            id="initial-balance"
            name="initial-balance"
            type="number"
            min="0"
            step="0.01"
            placeholder="R$ 0,00"
            value={initialBalanceInput}
            onChange={(e) => setInitialBalanceInput(e.target.value)}
            disabled={isProcessing}
          />
          <p className="text-xs text-muted-foreground">
            Dica: use apenas o valor físico disponível para troco no início do expediente.
          </p>
        </div>
      </CardContent>
      <CardFooter className="flex justify-end">
        <Button className="w-full sm:w-auto" onClick={handleOpenRegister} disabled={isProcessing}>
          {isProcessing && <Loader className="mr-2 h-4 w-4 animate-spin" />}
          {isProcessing ? 'Abrindo...' : 'Abrir caixa'}
        </Button>
      </CardFooter>
    </Card>
  );
}
