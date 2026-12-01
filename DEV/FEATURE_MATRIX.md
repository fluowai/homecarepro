# Feature Matrix - HomeCare Pro 360

| Feature | Status | Frontend | Backend | DB/RLS | Testes | Observação |
|---|---|---|---|---|---|---|
| Autenticação Supabase | IMPLEMENTADO | Sim | Sim | Sim | Parcial | Invite-only em produção |
| Multi-tenant e isolamento | PARCIALMENTE_IMPLEMENTADO | Sim | Sim | Sim | RLS opt-in | Novos módulos devem manter tenant_id/RLS |
| RBAC granular | PARCIALMENTE_IMPLEMENTADO | Parcial | Parcial | Parcial | Parcial | Falta matriz por ação/recurso completa |
| Dashboard executivo 360 | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | KPIs incompletos |
| CRM/funil comercial | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta automação/conversão completa |
| Paciente 360 | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Faltam abas/entidades completas |
| Avaliação inicial/admissão | NAO_IMPLEMENTADO | Não | Não | Não | Não | Criar formulários configuráveis |
| Plano de cuidado domiciliar | NAO_IMPLEMENTADO | Não | Não | Não | Não | Entidade versionada e integrada a plantões |
| Prontuário eletrônico | NAO_IMPLEMENTADO | Não | Não | Não | Não | Requer versionamento/auditoria/adendos |
| Medicamentos completo | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta prescrição/estoque/alertas completos |
| Escalas inteligentes OR-Tools | NAO_IMPLEMENTADO | Não | Não | Não | Não | Exige microsserviço FastAPI |
| Substituição inteligente | NAO_IMPLEMENTADO | Não | Não | Não | Não | Exige fila, ofertas, lock transacional |
| PWA profissional completo | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Offline/checklist/EVV incompletos |
| EVV check-in/check-out | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta geofence, exceções, auditoria completa |
| Portal familiar completo | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta vínculos/permissões/timeline autorizada |
| WhatsApp WhatsMeow legado | PARCIALMENTE_IMPLEMENTADO | Sim | Sim | Sim | Não | Deve ser migrado para WAHA |
| WhatsApp WAHA | NAO_IMPLEMENTADO | Não | Não | Não | Não | Obrigatório |
| Meta Cloud API oficial | NAO_IMPLEMENTADO | Não | Não | Não | Não | Obrigatório preservar/implementar |
| Inbox omnichannel unificada | NAO_IMPLEMENTADO | Não | Não | Não | Não | Comunicação interna e externa separadas |
| Automações BullMQ/Outbox | NAO_IMPLEMENTADO | Não | Não | Não | Não | Obrigatório |
| Agentes IA especializados | NAO_IMPLEMENTADO | Não | Não | Não | Não | Gemini pontual existente |
| RAG pgvector isolado | NAO_IMPLEMENTADO | Não | Não | Não | Não | Recomendado |
| Contratos completos | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta assinatura/versionamento |
| Financeiro completo | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta AP/AR/conciliação/repasses |
| Cooperativas completas | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Falta regras por vínculo |
| Convênios/TISS-TUSS avaliação | PARCIALMENTE_IMPLEMENTADO | Sim | Parcial | Parcial | Não | Sem integração externa |
| Equipamentos/estoque | NAO_IMPLEMENTADO | Não | Não | Não | Não | Novo módulo |
| Qualidade/ocorrências | NAO_IMPLEMENTADO | Não | Não | Não | Não | Novo módulo |
| Documentos/assinaturas | PARCIALMENTE_IMPLEMENTADO | Parcial | Parcial | Parcial | Não | Upload existe; falta governança completa |
| BI/Metabase opcional | NAO_IMPLEMENTADO | Não | Não | Não | Não | Avaliar após relatórios nativos |
