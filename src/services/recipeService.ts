import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { resolveTenantIdOrThrow } from "@/lib/tenant";
import type { TechnicalSheet } from "@/types";
import { serializeObject, setRecordActive } from "./utils";

export async function addTechnicalSheet(
  sheetData: Omit<TechnicalSheet, "id" | "createdAt" | "isActive">,
  tenantId?: string
): Promise<void> {
  const client = getSupabaseBrowserClient();
  const currentTenantId = resolveTenantIdOrThrow(tenantId);

  const { error } = await client.from("technical_sheets").insert({
    ...sheetData,
    tenantId: currentTenantId,
    isActive: true,
    createdAt: new Date().toISOString(),
  });

  if (error) throw error;
}

export async function updateTechnicalSheet(
  id: string,
  updatedData: Partial<Omit<TechnicalSheet, "id" | "createdAt" | "isActive">>,
  tenantId?: string
): Promise<void> {
  const client = getSupabaseBrowserClient();
  const currentTenantId = resolveTenantIdOrThrow(tenantId);

  const { error } = await client
    .from("technical_sheets")
    .update(updatedData)
    .eq("tenantId", currentTenantId)
    .eq("id", id);

  if (error) throw error;
}

export async function inactivateTechnicalSheet(
  id: string,
  tenantId?: string
): Promise<void> {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  await setRecordActive("technical_sheets", id, false, currentTenantId);
}

export async function reactivateTechnicalSheet(
  id: string,
  tenantId?: string
): Promise<void> {
  const currentTenantId = resolveTenantIdOrThrow(tenantId);
  await setRecordActive("technical_sheets", id, true, currentTenantId);
}

export async function getTechnicalSheets(tenantId?: string): Promise<TechnicalSheet[]> {
  const client = getSupabaseBrowserClient();
  const currentTenantId = resolveTenantIdOrThrow(tenantId);

  const { data, error } = await client
    .from("technical_sheets")
    .select("*")
    .eq("tenantId", currentTenantId);

  if (error) throw error;

  return serializeObject((data ?? []) as TechnicalSheet[]);
}
