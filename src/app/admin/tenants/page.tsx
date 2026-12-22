'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, RefreshCw, Users, Building2 } from 'lucide-react';
import { useSupabaseStore, useUser } from '@/supabase/compat';
import { useActiveTenant } from '@/hooks/use-active-tenant';
import {
  createTenant,
  getTenantMembers,
  inviteTenantMemberByUid,
  listUserTenants,
  switchActiveTenant,
} from '@/services';
import type { Tenant, TenantMember, TenantRole } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function TenantsPage() {
  const SupabaseStore = useSupabaseStore();
  const { user } = useUser();
  const { activeTenantId } = useActiveTenant();
  const { toast } = useToast();
  const router = useRouter();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(true);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isCreatingTenant, setIsCreatingTenant] = useState(false);
  const [isInviting, setIsInviting] = useState(false);

  const [newTenantName, setNewTenantName] = useState('');
  const [inviteUserId, setInviteUserId] = useState('');
  const [inviteRole, setInviteRole] = useState<TenantRole>('staff');

  const reloadTenants = useCallback(async () => {
    if (!user) return;
    setIsLoadingTenants(true);
    try {
      const nextTenants = await listUserTenants(SupabaseStore, user.uid);
      setTenants(nextTenants);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao carregar tenants', description: error.message });
    } finally {
      setIsLoadingTenants(false);
    }
  }, [SupabaseStore, toast, user]);

  useEffect(() => {
    if (!user) return;
    reloadTenants();
  }, [reloadTenants, user]);

  useEffect(() => {
    const run = async () => {
      if (!activeTenantId) {
        setMembers([]);
        return;
      }
      setIsLoadingMembers(true);
      try {
        const list = await getTenantMembers(SupabaseStore, activeTenantId);
        setMembers(list);
      } catch (error: any) {
        toast({ variant: 'destructive', title: 'Erro ao carregar membros', description: error.message });
      } finally {
        setIsLoadingMembers(false);
      }
    };

    run();
  }, [SupabaseStore, activeTenantId, toast]);

  const handleCreateTenant = async () => {
    if (!user) return;
    const normalizedName = newTenantName.trim();
    if (!normalizedName) {
      toast({ variant: 'destructive', title: 'Nome obrigatorio', description: 'Informe um nome para o tenant.' });
      return;
    }

    setIsCreatingTenant(true);
    try {
      await createTenant(SupabaseStore, user, normalizedName);
      setNewTenantName('');
      await reloadTenants();
      toast({ title: 'Tenant criado', description: `"${normalizedName}" foi criado com sucesso.` });
      router.refresh();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao criar tenant', description: error.message });
    } finally {
      setIsCreatingTenant(false);
    }
  };

  const handleSwitchTenant = async (tenantId: string) => {
    if (!user) return;
    try {
      await switchActiveTenant(SupabaseStore, user.uid, tenantId);
      toast({ title: 'Tenant ativo atualizado' });
      router.refresh();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao trocar tenant', description: error.message });
    }
  };

  const handleInviteMember = async () => {
    if (!activeTenantId) return;
    const normalizedUserId = inviteUserId.trim();
    if (!normalizedUserId) {
      toast({ variant: 'destructive', title: 'UID obrigatorio', description: 'Informe o UID do usuario.' });
      return;
    }

    setIsInviting(true);
    try {
      await inviteTenantMemberByUid(SupabaseStore, activeTenantId, normalizedUserId, inviteRole);
      setInviteUserId('');
      const list = await getTenantMembers(SupabaseStore, activeTenantId);
      setMembers(list);
      toast({ title: 'Membro adicionado', description: `UID ${normalizedUserId} agora faz parte do tenant.` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao convidar membro', description: error.message });
    } finally {
      setIsInviting(false);
    }
  };

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Tenant Ativo</CardTitle>
          <CardDescription>Troque entre tenants que voce participa.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {isLoadingTenants ? (
            <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando tenants...</div>
          ) : (
            <>
              <Select value={activeTenantId || undefined} onValueChange={handleSwitchTenant}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um tenant" />
                </SelectTrigger>
                <SelectContent>
                  {tenants.map((tenant) => (
                    <SelectItem key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex flex-wrap gap-2">
                {tenants.map((tenant) => (
                  <Badge key={tenant.id} variant={tenant.id === activeTenantId ? 'default' : 'outline'}>
                    {tenant.name}
                  </Badge>
                ))}
              </div>
              <Button variant="outline" onClick={reloadTenants} className="w-fit">
                <RefreshCw className="mr-2 h-4 w-4" /> Atualizar lista
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Criar Novo Tenant</CardTitle>
          <CardDescription>Crie uma nova empresa/operacao e torne-a ativa.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:max-w-md">
          <Label htmlFor="new-tenant-name">Nome</Label>
          <Input id="new-tenant-name" value={newTenantName} onChange={(e) => setNewTenantName(e.target.value)} placeholder="Ex: Joyce Cakes Filial 2" />
          <Button onClick={handleCreateTenant} disabled={isCreatingTenant}>
            {isCreatingTenant && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar tenant
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Membros do Tenant</CardTitle>
          <CardDescription>Convite por UID (sem email por enquanto).</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Label htmlFor="invite-user-id">UID do usuario</Label>
              <Input id="invite-user-id" value={inviteUserId} onChange={(e) => setInviteUserId(e.target.value)} placeholder="uid_do_usuario" />
            </div>
            <div>
              <Label htmlFor="invite-role">Papel</Label>
              <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as TenantRole)}>
                <SelectTrigger id="invite-role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">admin</SelectItem>
                  <SelectItem value="staff">staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleInviteMember} disabled={!activeTenantId || isInviting} className="w-fit">
            {isInviting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Convidar membro
          </Button>

          {isLoadingMembers ? (
            <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando membros...</div>
          ) : (
            <div className="grid gap-2">
              {members.map((member) => (
                <div key={member.id} className="flex items-center justify-between rounded border p-2 text-sm">
                  <span>{member.userId}</span>
                  <Badge variant="outline">{member.role}</Badge>
                </div>
              ))}
              {members.length === 0 && <p className="text-sm text-muted-foreground">Nenhum membro encontrado.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
