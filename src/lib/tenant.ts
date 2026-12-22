export type TenantScopedCollection =
  | "products"
  | "supplies"
  | "technical_sheets"
  | "financial_categories"
  | "orders"
  | "cash_registers";

export const resolveTenantId = (tenantId?: string | null): string | null => {
  const normalized = tenantId?.trim();
  if (normalized) return normalized;

  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem("activeTenantId")?.trim();
      return stored || null;
    } catch {
      return null;
    }
  }

  return null;
};

export const resolveTenantIdOrThrow = (tenantId?: string | null): string => {
  const resolved = resolveTenantId(tenantId);
  if (!resolved) {
    throw new Error("Tenant nao identificado. Faca login novamente.");
  }
  return resolved;
};

export const getTenantCollectionPath = (
  tenantId: string,
  collectionName: TenantScopedCollection
): string => `tenants/${tenantId}/${collectionName}`;
