# Implementation Status - HomeCare Pro 360

Data: 2026-12-01

## Status Geral

`EM_ANDAMENTO` - auditoria inicial concluída, hardening crítico iniciado. O escopo completo 360 é grande e não pode ser declarado concluído nesta execução sem infra/credenciais/migrations aplicadas/testes E2E completos.

## Entregas nesta execução

- Auditoria técnica inicial e matriz de funcionalidades.
- Correções críticas de segurança em WhatsApp: validação de tenant/ownership, webhook auth obrigatória quando configurada, idempotência básica, normalização de eventos, tratamento de erros.
- Correção no store WhatsApp: tratamento de `response.ok`, estados de erro, refresh pós-envio.
- Hardening de upload: validação de MIME/tamanho, nome seguro, chave por tenant, endpoint autenticado; preparação para URLs assinadas/privadas.
- Service worker: remoção de cache genérico de API autenticada/sensível.
- Comunicação: início de unificação com dados reais de WhatsApp/threads.
- Documentação base 360 criada em `DEV/`.

## Bloqueios / Dependências Externas

- Rotação de `SUPABASE_SERVICE_ROLE_KEY` e purge de histórico git: ação manual externa.
- WAHA real: requer imagem/licença/configuração de rede/volumes/segredos no ambiente alvo.
- Redis/BullMQ/OR-Tools/FastAPI/Metabase/Documenso/Formbricks/LiteLLM: requer decisão de infra e provisionamento.
- Aplicação de migrations no Supabase remoto e testes RLS/E2E completos: requer credenciais e ambiente.
- Meta Cloud API: requer app/token/webhook oficiais.

## Próximas Fases Prioritárias

1. Finalizar abstração `MessagingProvider` + `WahaProvider` + migração controlada WhatsMeow->WAHA.
2. Introduzir Redis/BullMQ + outbox + workers idempotentes.
3. Criar `services/optimizer` com FastAPI/OR-Tools e contratos internos.
4. Implementar substituições, confirmações e automações operacionais.
5. Evoluir PWA profissional, EVV, prontuário, portal familiar e módulos financeiros.

## Evidências

- Auditoria: `DEV/AUDIT_HOMECARE_360.md`
- Matriz: `DEV/FEATURE_MATRIX.md`
- Verificação: `DEV/VERIFY.md`
- Handoff: `DEV/HANDOFF.md`
