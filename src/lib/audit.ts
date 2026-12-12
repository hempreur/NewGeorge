import "server-only";
import { db, schema } from "@/db";
import { getClientIp } from "./security";
import type { AdminUser } from "./auth";

export async function audit(
  admin: Pick<AdminUser, "id" | "username"> | null,
  action: string,
  entity?: string,
  entityId?: string | number | null,
  details?: Record<string, unknown>,
) {
  await db.insert(schema.auditLogs).values({
    adminId: admin?.id ?? null,
    adminName: admin?.username ?? null,
    action,
    entity: entity ?? null,
    entityId: entityId == null ? null : String(entityId),
    details: details ?? null,
    ip: await getClientIp().catch(() => null),
  });
}
