import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseTimestamp, isDateInstance } from "@/lib/timestamp-utils";

export const setRecordActive = async (
  table: "products" | "supplies" | "technical_sheets",
  id: string,
  isActive: boolean,
  tenantId: string
): Promise<void> => {
  const client = getSupabaseBrowserClient();
  const { error } = await client
    .from(table)
    .update({ isActive })
    .eq("tenantId", tenantId)
    .eq("id", id);

  if (error) {
    throw error;
  }
};

export function serializeObject<T>(obj: T): T {
  if (obj === null || obj === undefined || typeof obj !== "object") {
    return obj;
  }

  if (isSupabaseTimestamp(obj)) {
    return obj.toDate().toISOString() as unknown as T;
  }

  if (isDateInstance(obj)) {
    return obj.toISOString() as unknown as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => serializeObject(item)) as unknown as T;
  }

  const newObj = {} as { [key: string]: any };
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      newObj[key] = serializeObject(obj[key as keyof T]);
    }
  }

  return newObj as T;
}
