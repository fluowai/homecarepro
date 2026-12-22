-- LGPD Audit Logs (trilha de auditoria imutável)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT REFERENCES public.tenants(id) ON DELETE SET NULL,
  actor_user_id UUID,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created_at
  ON public.audit_logs (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_resource
  ON public.audit_logs (resource_type, resource_id);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Somente leitura para administradores do tenant; escrita via service_role
CREATE POLICY "audit_logs_select_tenant_admin"
  ON public.audit_logs
  FOR SELECT
  USING (
    auth.uid() IS NOT NULL
    AND (
      public.has_tenant_access(tenant_id)
      AND public.get_user_role() IN ('admin', 'superadmin', 'super_admin', 'owner', 'mega_admin')
    )
  );
