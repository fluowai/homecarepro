import type { SupabaseClient } from '@supabase/supabase-js';

export interface AuditLogInput {
  tenantId?: string | null;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Persists an LGPD audit event without failing the primary business request.
 */
export async function recordAuditLog(
  supabaseAdmin: SupabaseClient,
  input: AuditLogInput
): Promise<void> {
  try {
    await supabaseAdmin.from('audit_logs').insert({
      tenant_id: input.tenantId ?? null,
      actor_user_id: input.actorUserId ?? null,
      actor_role: input.actorRole ?? null,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId ?? null,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      metadata: input.metadata ?? {},
    });
  } catch (err) {
    console.error('[audit] failed to record audit log:', err);
  }
}
