# Verificação

## 2026-12-01 - Auditoria inicial e hardening crítico

| Item | Resultado |
|---|---|
| Auditoria do repositório e matriz 360 | ✅ `DEV/AUDIT_HOMECARE_360.md`, `DEV/FEATURE_MATRIX.md`, `DEV/IMPLEMENTATION_STATUS.md` criados |
| WhatsApp route hardening | ✅ webhook auth obrigatório em produção quando segredo configurado, idempotência básica, normalização, tenant ownership em QR/envio |
| WhatsApp store | ✅ tratamento de `response.ok`, erros e estados |
| Service worker / PWA | ✅ removido cache genérico de `/api/` no `src/sw.ts` e no Workbox de `vite.config.ts`; APIs passam pela rede |
| Upload | ✅ validação MIME/tamanho, chave por tenant, signed download endpoint, cliente compatível com `objectKey`/URL assinada e fallback legado de URL |
| Typecheck | ❌ ambiente sem `node_modules` (`TS2688 @types/node`, `vite/client`) |
| Testes unitários/server | ❌ ambiente sem `node_modules` (`vitest` não encontrado) |
| Build / E2E / RLS | ⚠️ não executado (deps/credenciais/ambiente) |

## Riscos / pendências

- WAHA real, Redis/BullMQ, OR-Tools/FastAPI, Meta Cloud, IA gateway e módulos 360 completos ainda não implementados.
- Rotação de segredos/purge git histórico continua pendência externa.
- Upload agora retorna `objectKey` e `publicUrl` assinado temporário para compatibilidade; migrar consumidores para download assinado sob demanda onde necessário.
