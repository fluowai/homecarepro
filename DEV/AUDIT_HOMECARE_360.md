# HomeCare Pro 360 - Auditoria Inicial

Data: 2026-12-01
Base: `D:\homecarepro\homecarepro` (branch `feature/minio-upload`, HEAD `0e874bc`)

## Resumo Executivo

O HomeCare Pro já possui base SaaS multi-tenant funcional em React/Vite + Express + Supabase, com módulos operacionais, PWA, RBAC parcial, convites, billing/Asaas e integração WhatsApp via serviço WhatsMeow. Não há base WAHA, OR-Tools/FastAPI, BullMQ/Redis, gateway IA multiprovedor, prontuário eletrônico completo, EVV robusto, motor de automações/eventos, nem documentação 360 exigida.

A execução deve ser incremental: hardening e correções críticas primeiro, depois WAHA/omnichannel, escalas/otimização, automações, PWA profissional, assistencial, familiar, comercial/contratos, financeiro/cooperativas, IA e homologação.

## Inventário Técnico

- Frontend: React 19, TypeScript, Vite 6, Tailwind 4, Zustand, PWA via `vite-plugin-pwa`.
- Backend: Node/Express em `server.ts` + `src/server/app.ts`; rotas WhatsApp em `src/server/routes/whatsapp.ts`.
- Dados: Supabase/Postgres, 33 migrations em `supabase/migrations`.
- Auth/RBAC: Supabase Auth, `user_profiles`, `user_tenants`, RLS por tenant/árvore; RBAC server-side parcial.
- Deploy: Dockerfile, docker-compose.prod.yml, Traefik, Swarm, Portainer esperado externamente.
- Testes: Vitest + Playwright configurados; `tests/server.test.ts`, `tests/rls.integration.test.ts`.

## Achados Críticos

| ID | Severidade | Achado | Evidência | Ação |
|---|---|---|---|---|
| SEC-001 | Crítica | Rotas WhatsApp sem validação de posse da instância por tenant nas operações de QR/envio; webhook com auth opcional | `src/server/routes/whatsapp.ts` | Enforce auth webhook, resolver instância por tenant, validar ownership, idempotência, normalização |
| SEC-002 | Alta | Upload retorna URL pública e não valida tipo/tamanho/acesso | `src/lib/upload.ts`, `src/server/minio.ts`, `src/server/app.ts` `/api/upload/presigned-url` | Validar MIME/tamanho, chave por tenant, URLs assinadas/download controlado, auditoria |
| SEC-003 | Alta | Service worker cacheia `/api/` genericamente | `src/sw.ts`, `vite.config.ts` | Remover cache genérico de API autenticada/sensível; manter cache estático seguro |
| SEC-004 | Alta | Credenciais expostas em histórico git relatadas por docs | `DEV/CONTEXT.md`, `DEV/PRODUCTION_READINESS.md` | Rotação/purga externa obrigatória; documentar procedimento e secret scanning |
| SEC-005 | Alta | WhatsApp store não trata `response.ok`/erros de envio/criação | `src/whatsappStore.ts` | Tratar erros, estados, refresh, sincronização |
| SEC-006 | Média | Central de comunicação interna desconectada do WhatsApp real | `src/components/CommunicationView.tsx` | Unificar inbox com threads/mensagens WhatsApp e contexto |
| SEC-007 | Alta | Sem WAHA; integração atual amarrada a WhatsMeow | `src/server/routes/whatsapp.ts`, `package.json`, `docker-compose.prod.yml` | Criar abstração MessagingProvider e adaptador WAHA com migração controlada |
| SEC-008 | Alta | Sem BullMQ/Redis/Outbox para eventos, webhooks e automações | `package.json`, backend | Introduzir fila/worker/outbox incrementalmente |
| SEC-009 | Alta | Sem OR-Tools/FastAPI para otimização de escalas | ausência de `services/optimizer` | Criar microsserviço e contratos internos |
| SEC-010 | Média | `CommunicationView`/WhatsApp usam dados simulados/parciais em alguns fluxos | UI/components | Conectar dados reais e estados explícitos |

## Matriz Inicial de Funcionalidades

| Domínio | Status | Observação |
|---|---|---|
| Auth/Supabase | IMPLEMENTADO | Login, convite, perfis, sessão |
| Multi-tenant/RLS | PARCIALMENTE_IMPLEMENTADO | Há RLS e árvore; precisa auditoria contínua por novos módulos |
| RBAC | PARCIALMENTE_IMPLEMENTADO | Perfis existem; falta granularidade/permissões por ação em todos módulos |
| Dashboard | PARCIALMENTE_IMPLEMENTADO | Existe, mas não cobre todos KPIs 360 |
| CRM/Comercial | PARCIALMENTE_IMPLEMENTADO | Leads/propostas existem; funil 360 incompleto |
| Paciente 360 | PARCIALMENTE_IMPLEMENTADO | Cadastro completo parcial; faltam abas/entidades 360 |
| Escalas | PARCIALMENTE_IMPLEMENTADO | Agenda/visitas existem; falta motor OR-Tools, estados completos, otimização |
| Substituições | NAO_IMPLEMENTADO | Sem central e ofertas transacionais |
| PWA Profissional | PARCIALMENTE_IMPLEMENTADO | Existe app/check-in; falta fluxo completo offline/EVV robusto |
| Prontuário eletrônico | NAO_IMPLEMENTADO | Timeline existe; não é prontuário versionado/auditável completo |
| Medicamentos | PARCIALMENTE_IMPLEMENTADO | Cadastro/administração básica; falta fluxo completo prescrição/estoque |
| Portal familiar | PARCIALMENTE_IMPLEMENTADO | Existe dashboard familiar; falta vínculos/permissões/auditoria completos |
| WhatsApp não oficial | PARCIALMENTE_IMPLEMENTADO | WhatsMeow atual; WAHA obrigatório ausente |
| WhatsApp oficial | NAO_IMPLEMENTADO | Sem Meta Cloud API provider |
| Omnichannel | NAO_IMPLEMENTADO | Inbox interna e WhatsApp separados |
| Automações/BullMQ | NAO_IMPLEMENTADO | Sem Redis/BullMQ/outbox |
| IA agentes/RAG | PARCIALMENTE_IMPLEMENTADO | Gemini pontual; sem gateway multiprovedor, agentes, RAG, auditoria |
| Contratos | PARCIALMENTE_IMPLEMENTADO | Existe; falta assinatura/documentos/geração completa 360 |
| Financeiro | PARCIALMENTE_IMPLEMENTADO | Faturamento/Asaas parcial; falta contas a pagar/receber completo/conciliação |
| Cooperativas | PARCIALMENTE_IMPLEMENTADO | Telas existem; falta modelo completo operacional/financeiro |
| Convênios | PARCIALMENTE_IMPLEMENTADO | Cadastro básico; falta autorizações/glosas/faturamento |
| Equipamentos/Estoque | NAO_IMPLEMENTADO | Ausente |
| Qualidade/Ocorrências | NAO_IMPLEMENTADO | Alertas existem; falta central de ocorrências/planos de ação |
| Documentos/Assinaturas | PARCIALMENTE_IMPLEMENTADO | Arquivos existem; falta gestão documental completa/assinatura |
| BI/Relatórios | PARCIALMENTE_IMPLEMENTADO | Relatórios básicos; faltam exportações e cobertura 360 |

## Plano de Execução Imediato

1. Hardening crítico: WhatsApp tenant auth, upload privado/validado, SW sem cache sensível, erros de store, documentação de segurança.
2. Abstração de mensageria: interfaces provider, WAHA adapter, normalização de eventos, migrations de compatibilidade.
3. Fila/outbox: Redis/BullMQ, workers, webhooks idempotentes.
4. Escalas: OR-Tools FastAPI service, contratos de otimização, estados e aprovação.
5. Módulos assistenciais/familiar/comercial/financeiro/IA incrementais com migrations e testes.

## Restrições e Dependências Externas

- Rotação de segredos Supabase e purge git: ação manual/externa com credenciais de admin.
- WAHA Plus/Core, Meta Cloud API, provedores IA, gateways de pagamento, Documenso/Formbricks/Metabase: dependem de credenciais/licença/infra.
- Aplicação de migrations em Supabase de produção/staging: requer ambiente/credenciais.
- Não declarar concluído sem testes/evidência.
