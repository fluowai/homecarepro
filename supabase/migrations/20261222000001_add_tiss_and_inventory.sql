-- TISS (XML ANS) Batches, Glosas Control, and Patient Home Inventory (Kit Paciente)

CREATE TABLE IF NOT EXISTS public.tiss_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  insurance_name TEXT NOT NULL,
  ans_registry_code TEXT,
  batch_number TEXT NOT NULL,
  tiss_version TEXT NOT NULL DEFAULT '4.01.00',
  competence_month TEXT NOT NULL, -- YYYY-MM
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'validated', 'sent', 'accepted', 'glosa', 'paid')),
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  guides_count INTEGER NOT NULL DEFAULT 0,
  xml_storage_key TEXT,
  protocol_number TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tiss_glosas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES public.tiss_batches(id) ON DELETE CASCADE,
  guide_number TEXT NOT NULL,
  glosa_code TEXT,
  reason TEXT NOT NULL,
  disallowed_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'appealed', 'recovered', 'accepted_loss')),
  appeal_deadline DATE,
  appeal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.patient_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  item_type TEXT NOT NULL DEFAULT 'material' CHECK (item_type IN ('medication', 'material', 'equipment')),
  sku_or_tuss TEXT,
  batch_lot TEXT,
  expires_at DATE,
  quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
  min_quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'un',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tiss_batches_tenant ON public.tiss_batches (tenant_id, competence_month);
CREATE INDEX IF NOT EXISTS idx_tiss_glosas_tenant_status ON public.tiss_glosas (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_patient_inventory_tenant_patient ON public.patient_inventory (tenant_id, patient_id);

ALTER TABLE public.tiss_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tiss_glosas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tiss_batches_tenant_access"
  ON public.tiss_batches
  FOR ALL
  USING (auth.uid() IS NOT NULL AND public.has_tenant_access(tenant_id))
  WITH CHECK (auth.uid() IS NOT NULL AND public.has_tenant_access(tenant_id));

CREATE POLICY "tiss_glosas_tenant_access"
  ON public.tiss_glosas
  FOR ALL
  USING (auth.uid() IS NOT NULL AND public.has_tenant_access(tenant_id))
  WITH CHECK (auth.uid() IS NOT NULL AND public.has_tenant_access(tenant_id));

CREATE POLICY "patient_inventory_tenant_access"
  ON public.patient_inventory
  FOR ALL
  USING (auth.uid() IS NOT NULL AND public.has_tenant_access(tenant_id))
  WITH CHECK (auth.uid() IS NOT NULL AND public.has_tenant_access(tenant_id));
