"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChefHat,
  Home,
  Loader2,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Users,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { useActiveTenant } from "@/hooks/use-active-tenant";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  createTenant,
  getTenantMembers,
  inviteTenantMemberByUid,
  listUserTenants,
  recalculateTenantCosts,
  switchActiveTenant,
  updateTenantSettings,
} from "@/services";
import { useCurrentUser } from "@/supabase";
import type { Tenant, TenantMember, TenantRole, TenantSettings } from "@/types";

const ROLE_LABELS: Record<TenantRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  staff: "Equipe",
};

const BEGINNER_PRESET: TenantSettings = {
  operation_mode: "beginner",
  auto_deduct_supplies_on_production: false,
  auto_recalculate_costs: true,
};

const PROFESSIONAL_PRESET: TenantSettings = {
  operation_mode: "professional",
  auto_deduct_supplies_on_production: true,
  auto_recalculate_costs: true,
};

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const {
    activeTenantId,
    tenantRole,
    isTenantAdmin,
    tenantSettings,
    refreshTenantSettings,
  } = useActiveTenant();
  const { toast } = useToast();
  const router = useRouter();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(true);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isCreatingTenant, setIsCreatingTenant] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const [draftSettings, setDraftSettings] = useState<TenantSettings>(tenantSettings);
  const [newTenantName, setNewTenantName] = useState("");
  const [inviteUserId, setInviteUserId] = useState("");
  const [inviteRole, setInviteRole] = useState<TenantRole>("staff");

  useEffect(() => {
    setDraftSettings(tenantSettings);
  }, [tenantSettings]);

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

  const handleSaveSettings = async () => {
    if (!activeTenantId || !isTenantAdmin) return;
    setIsSavingSettings(true);
    try {
      await updateTenantSettings(activeTenantId, draftSettings);
      await refreshTenantSettings();
      toast({
        title: "Preferências salvas",
        description:
          draftSettings.operation_mode === "professional"
            ? "Modo Profissional ativo. Baixa automática de insumos configurada."
            : "Modo Iniciante ativo. Operação simplificada para o dia a dia.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao salvar preferências",
        description: error.message,
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleRecalculateCosts = async () => {
    if (!activeTenantId) return;
    setIsRecalculating(true);
    try {
      const result = await recalculateTenantCosts(activeTenantId);
      toast({
        title: "Custos atualizados",
        description: `${result.sheets_updated} receita(s) e ${result.products_updated} produto(s) recalculados.`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Erro ao recalcular custos",
        description: error.message,
      });
    } finally {
      setIsRecalculating(false);
    }
  };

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
                <SlidersHorizontal className="h-5 w-5" /> Perfil e Operação da Confeitaria
              </CardTitle>
              <CardDescription>
                Escolha o nível de controle que faz sentido para sua rotina hoje. Você pode mudar a qualquer momento.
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
        <CardContent className="grid gap-5">
          <div className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              disabled={!isTenantAdmin}
              onClick={() => setDraftSettings(BEGINNER_PRESET)}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                draftSettings.operation_mode === "beginner"
                  ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                  : "hover:bg-muted/40",
                !isTenantAdmin && "cursor-not-allowed opacity-70"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold">
                  <Home className="h-4 w-4 text-primary" />
                  Modo Iniciante
                </span>
                {draftSettings.operation_mode === "beginner" && <Badge>Selecionado</Badge>}
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Ideal para confeiteiras em casa / sob encomenda. Sem baixa automática complexa de ingredientes na produção.
              </p>
            </button>

            <button
              type="button"
              disabled={!isTenantAdmin}
              onClick={() => setDraftSettings(PROFESSIONAL_PRESET)}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                draftSettings.operation_mode === "professional"
                  ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                  : "hover:bg-muted/40",
                !isTenantAdmin && "cursor-not-allowed opacity-70"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold">
                  <ChefHat className="h-4 w-4 text-primary" />
                  Modo Profissional
                </span>
                {draftSettings.operation_mode === "professional" && <Badge>Selecionado</Badge>}
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Ideal para produção recorrente e equipe. Ativa baixa automática de ingredientes e embalagens ao registrar produção.
              </p>
            </button>
          </div>

          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="auto-deduct-toggle" className="font-medium">
                  Baixar ingredientes e embalagens automaticamente ao registrar produção
                </Label>
                <p className="text-xs text-muted-foreground">
                  Quando ativado, o botão &ldquo;Registrar Produção&rdquo; já vem marcado para descontar os insumos da ficha técnica.
                </p>
              </div>
              <Switch
                id="auto-deduct-toggle"
                checked={draftSettings.auto_deduct_supplies_on_production}
                disabled={!isTenantAdmin}
                onCheckedChange={(checked) =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    operation_mode: checked ? "professional" : "beginner",
                    auto_deduct_supplies_on_production: checked,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="auto-recalc-toggle" className="font-medium">
                  Recalcular custo de receitas e produtos quando um insumo mudar de preço
                </Label>
                <p className="text-xs text-muted-foreground">
                  Mantém sempre seu custo técnico atualizado (o preço de venda final nunca é alterado sozinho).
                </p>
              </div>
              <Switch
                id="auto-recalc-toggle"
                checked={draftSettings.auto_recalculate_costs}
                disabled={!isTenantAdmin}
                onCheckedChange={(checked) =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    auto_recalculate_costs: checked,
                  }))
                }
              />
            </div>
          </div>

          {!isTenantAdmin && (
            <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
              Apenas proprietários e administradores podem alterar as preferências da empresa.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleSaveSettings}
              disabled={!activeTenantId || !isTenantAdmin || isSavingSettings}
            >
              {isSavingSettings && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar preferências
            </Button>
            <Button
              variant="outline"
              onClick={handleRecalculateCosts}
              disabled={!activeTenantId || isRecalculating}
            >
              {isRecalculating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Recalcular custos agora
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" /> Empresa Ativa
          </CardTitle>
          <CardDescription>
            Alterne entre as confeitarias ou unidades às quais você tem acesso.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {isLoadingTenants ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando empresas...
            </div>
          ) : (
            <>
              <Select value={activeTenantId || undefined} onValueChange={handleSwitchTenant}>
                <SelectTrigger className="w-full">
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
        <CardContent className="grid gap-3">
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
      </div>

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
