'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSupabase } from '@/supabase';
import type { TenantRole, TenantSettings, UserProfile } from '@/types';

export const DEFAULT_TENANT_SETTINGS: TenantSettings = {
  operation_mode: 'beginner',
  auto_deduct_supplies_on_production: false,
  auto_recalculate_costs: true,
};

function normalizeSettings(raw: unknown): TenantSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_TENANT_SETTINGS;
  const obj = raw as Partial<TenantSettings>;
  return {
    operation_mode: obj.operation_mode === 'professional' ? 'professional' : 'beginner',
    auto_deduct_supplies_on_production: Boolean(obj.auto_deduct_supplies_on_production),
    auto_recalculate_costs:
      obj.auto_recalculate_costs === undefined ? true : Boolean(obj.auto_recalculate_costs),
  };
}

export function useActiveTenant() {
  const { client, user, isLoading: isUserLoading } = useSupabase();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [tenantRole, setTenantRole] = useState<TenantRole | null>(null);
  const [tenantSettings, setTenantSettings] = useState<TenantSettings>(DEFAULT_TENANT_SETTINGS);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [hasTriedBackfill, setHasTriedBackfill] = useState(false);
  const [storedTenantId, setStoredTenantId] = useState<string | null>(null);

  const userId = user?.id ?? null;

  const activeTenantId = useMemo(() => {
    const fromProfile = userProfile?.activeTenantId;
    if (fromProfile && fromProfile.trim().length > 0) return fromProfile;
    return storedTenantId;
  }, [storedTenantId, userProfile]);

  const isTenantAdmin = tenantRole === 'owner' || tenantRole === 'admin';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!userId) {
      setStoredTenantId(null);
      return;
    }

    const userScoped = window.localStorage.getItem(`activeTenantId:${userId}`);
    const legacy = window.localStorage.getItem('activeTenantId');
    setStoredTenantId(userScoped || legacy || null);
  }, [userId]);

  useEffect(() => {
    let ignore = false;

    if (!userId || !user) {
      setUserProfile(null);
      return;
    }

    const safeUser = user;

    (async () => {
      setIsProfileLoading(true);
      try {
        const { data, error } = await client
          .from('profiles')
          .select('user_id,email,name,active_tenant_id,active_cash_register_id')
          .eq('user_id', userId)
          .maybeSingle();

        if (ignore) return;
        if (error) throw error;

        if (!data) {
          if (!hasTriedBackfill) {
            setHasTriedBackfill(true);
            try {
              await client.rpc('ensure_profile_and_tenant');
              const retry = await client
                .from('profiles')
                .select('user_id,email,name,active_tenant_id,active_cash_register_id')
                .eq('user_id', userId)
                .maybeSingle();
              if (!retry.error && retry.data) {
                setUserProfile({
                  id: retry.data.user_id,
                  email: retry.data.email ?? safeUser.email ?? '',
                  name: retry.data.name ?? safeUser.user_metadata?.name ?? '',
                  activeTenantId: retry.data.active_tenant_id ?? null,
                  activeCashRegisterId: retry.data.active_cash_register_id ?? null,
                });
                return;
              }
            } catch (err) {
              console.error('Falha ao rodar backfill de profile/tenant:', err);
            }
          }

          setUserProfile({
            id: userId,
            email: safeUser.email ?? '',
            name: safeUser.user_metadata?.name ?? '',
            activeTenantId: null,
            activeCashRegisterId: null,
          });
          return;
        }

        setUserProfile({
          id: data.user_id,
          email: data.email ?? safeUser.email ?? '',
          name: data.name ?? safeUser.user_metadata?.name ?? '',
          activeTenantId: data.active_tenant_id ?? null,
          activeCashRegisterId: data.active_cash_register_id ?? null,
        });
      } catch (err: unknown) {
        if (ignore) return;
        console.error('Falha ao carregar profile do Supabase:', err);
        setUserProfile({
          id: userId,
          email: safeUser.email ?? '',
          name: safeUser.user_metadata?.name ?? '',
          activeTenantId: null,
          activeCashRegisterId: null,
        });
      } finally {
        if (ignore) return;
        setIsProfileLoading(false);
      }
    })();

    return () => {
      ignore = true;
    };
  }, [client, hasTriedBackfill, user, userId]);

  const refreshTenantSettings = useCallback(async () => {
    if (!activeTenantId) {
      setTenantSettings(DEFAULT_TENANT_SETTINGS);
      return;
    }

    try {
      const { data, error } = await client
        .from('tenants')
        .select('settings')
        .eq('id', activeTenantId)
        .maybeSingle();

      if (error || !data) {
        setTenantSettings(DEFAULT_TENANT_SETTINGS);
        return;
      }

      setTenantSettings(normalizeSettings(data.settings));
    } catch {
      setTenantSettings(DEFAULT_TENANT_SETTINGS);
    }
  }, [activeTenantId, client]);

  useEffect(() => {
    let ignore = false;
    if (!userId || !activeTenantId) {
      setTenantRole(null);
      setTenantSettings(DEFAULT_TENANT_SETTINGS);
      return;
    }

    (async () => {
      try {
        const [{ data: memberData, error: memberError }, { data: tenantData, error: tenantError }] =
          await Promise.all([
            client
              .from('tenant_members')
              .select('role')
              .eq('tenantId', activeTenantId)
              .eq('userId', userId)
              .eq('status', 'active')
              .maybeSingle(),
            client.from('tenants').select('settings').eq('id', activeTenantId).maybeSingle(),
          ]);

        if (ignore) return;
        setTenantRole(!memberError && memberData ? (memberData.role as TenantRole) : null);
        setTenantSettings(
          !tenantError && tenantData ? normalizeSettings(tenantData.settings) : DEFAULT_TENANT_SETTINGS
        );
      } catch {
        if (!ignore) {
          setTenantRole(null);
          setTenantSettings(DEFAULT_TENANT_SETTINGS);
        }
      }
    })();

    return () => {
      ignore = true;
    };
  }, [client, userId, activeTenantId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTenantId) {
      window.localStorage.setItem('activeTenantId', activeTenantId);
      if (userId) {
        window.localStorage.setItem(`activeTenantId:${userId}`, activeTenantId);
      }
    }
  }, [activeTenantId, userId]);

  return {
    activeTenantId,
    userProfile,
    tenantRole,
    isTenantAdmin,
    tenantSettings,
    refreshTenantSettings,
    isLoading: isUserLoading || isProfileLoading,
  };
}
