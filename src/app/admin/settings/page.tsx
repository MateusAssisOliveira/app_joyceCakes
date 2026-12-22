"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2, RefreshCw, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useActiveTenant } from "@/hooks/use-active-tenant";
import { useToast } from "@/hooks/use-toast";
import {
  createTenant,
  getTenantMembers,
  inviteTenantMemberByUid,
  listUserTenants,
  switchActiveTenant,
} from "@/services";
import { useCurrentUser } from "@/supabase";
import type { Tenant, TenantMember, TenantRole } from "@/types";

const ROLE_LABELS: Record<TenantRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  staff: "Equipe",
};

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const { activeTenantId, tenantRole, isTenantAdmin } = useActiveTenant();
  const { toast } = useToast();
  const router = useRouter();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(true);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isCreatingTenant, setIsCreatingTenant] = useState(false);
  const [isInviting, setIsInviting] = useState(false);

  const [newTenantName, setNewTenantName] = useState("");
  const [inviteUserId, setInviteUserId] = useState("");
  const [inviteRole, setInviteRole] = useState<TenantRole>("staff");

  const reloadTenants = useCallback(async () => {
    if (!user) return;
    setIsLoadingTenants(true);
    try {
      const nextTenants = await listUserTenants(user.uid);
      setTenants(nextTenants);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao carregar empresas",
        description: error.message,
      });
    } finally {
      setIsLoadingTenants(false);
    }
  }, [toast, user]);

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
        const list = await getTenantMembers(activeTenantId);
        setMembers(list);
      } catch (error: any) {
        toast({
          variant: "destructive",
          title: "Erro ao carregar equipe",
          description: error.message,
        });
      } finally {
        setIsLoadingMembers(false);
      }
    };

    run();
  }, [activeTenantId, toast]);

  const handleCreateTenant = async () => {
    if (!user) return;
    const normalizedName = newTenantName.trim();
    if (!normalizedName) {
      toast({
        variant: "destructive",
        title: "Nome obrigatório",
        description: "Informe um nome para a nova empresa ou unidade.",
      });
      return;
    }

    setIsCreatingTenant(true);
    try {
      await createTenant(user, normalizedName);
      setNewTenantName("");
      await reloadTenants();
      toast({
        title: "Empresa criada",
        description: `"${normalizedName}" foi criada e definida como ativa.`,
      });
      router.refresh();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao criar empresa",
        description: error.message,
      });
    } finally {
      setIsCreatingTenant(false);
    }
  };

  const handleSwitchTenant = async (tenantId: string) => {
    if (!user) return;
    try {
      await switchActiveTenant(user.uid, tenantId);
      toast({ title: "Empresa ativa atualizada" });
      router.refresh();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao trocar empresa",
        description: error.message,
      });
    }
  };

  const handleInviteMember = async () => {
    if (!activeTenantId || !isTenantAdmin) return;
    const normalizedUserId = inviteUserId.trim();
    if (!normalizedUserId) {
      toast({
        variant: "destructive",
        title: "UID obrigatório",
        description: "Informe o identificador (UID) do usuário.",
      });
      return;
    }

    setIsInviting(true);
    try {
      await inviteTenantMemberByUid(activeTenantId, normalizedUserId, inviteRole);
      setInviteUserId("");
      const list = await getTenantMembers(activeTenantId);
      setMembers(list);
      toast({
        title: "Membro adicionado",
        description: "O usuário agora tem acesso a esta empresa.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao adicionar membro",
        description: error.message,
      });
    } finally {
      setIsInviting(false);
    }
  };

  return (
    <div className="w-full grid gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" /> Empresa Ativa
              </CardTitle>
              <CardDescription>
                Alterne entre as confeitarias ou unidades às quais você tem acesso.
              </CardDescription>
            </div>
            {tenantRole && (
              <Badge variant="secondary" className="gap-1">
                <Shield className="h-3.5 w-3.5" />
                Seu papel: {ROLE_LABELS[tenantRole]}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          {isLoadingTenants ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando empresas...
            </div>
          ) : (
            <>
              <Select value={activeTenantId || undefined} onValueChange={handleSwitchTenant}>
                <SelectTrigger className="sm:max-w-md">
                  <SelectValue placeholder="Selecione uma empresa" />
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
                  <Badge
                    key={tenant.id}
                    variant={tenant.id === activeTenantId ? "default" : "outline"}
                  >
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
          <CardTitle>Criar Nova Empresa / Unidade</CardTitle>
          <CardDescription>
            Cadastre uma nova confeitaria ou filial e torne-a ativa.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:max-w-md">
          <Label htmlFor="new-tenant-name">Nome da empresa</Label>
          <Input
            id="new-tenant-name"
            value={newTenantName}
            onChange={(e) => setNewTenantName(e.target.value)}
            placeholder="Ex: Joyce Cakes — Unidade Centro"
          />
          <Button onClick={handleCreateTenant} disabled={isCreatingTenant} className="w-fit">
            {isCreatingTenant && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar empresa
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" /> Equipe & Permissões
          </CardTitle>
          <CardDescription>
            Gerencie quem pode acessar os dados desta empresa e com qual nível de permissão.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {isTenantAdmin ? (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2 grid gap-1.5">
                  <Label htmlFor="invite-user-id">UID do usuário</Label>
                  <Input
                    id="invite-user-id"
                    value={inviteUserId}
                    onChange={(e) => setInviteUserId(e.target.value)}
                    placeholder="Ex.: dce339f7-1c2f-4880-8338-b1c416a4f275"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="invite-role">Papel</Label>
                  <Select
                    value={inviteRole}
                    onValueChange={(value) => setInviteRole(value as TenantRole)}
                  >
                    <SelectTrigger id="invite-role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Administrador</SelectItem>
                      <SelectItem value="staff">Equipe</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                onClick={handleInviteMember}
                disabled={!activeTenantId || isInviting}
                className="w-fit"
              >
                {isInviting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Adicionar membro
              </Button>
            </>
          ) : (
            <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
              Apenas proprietários e administradores podem adicionar ou alterar membros da equipe.
            </p>
          )}

          {isLoadingMembers ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando equipe...
            </div>
          ) : (
            <div className="grid gap-2">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
                >
                  <span className="font-mono text-xs sm:text-sm break-all">{member.userId}</span>
                  <Badge variant="outline">{ROLE_LABELS[member.role] || member.role}</Badge>
                </div>
              ))}
              {members.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum membro encontrado.</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
