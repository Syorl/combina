# Relatório f11-07
Branch: tarefa/f11-07-deploy-gratis
Status: concluído

## Feito
- Adaptador `ARMAZENAMENTO=s3` privado em streaming (`@aws-sdk/client-s3`, `IfNoneMatch: '*'`, `requestChecksumCalculation: 'WHEN_REQUIRED'` para Supabase S3, bloqueio de path traversal e validação em `env.validation.ts`), mantendo `local` e `gcs` → `api/src/shared/armazenamento/armazenamento-s3.adaptador.ts`, `armazenamento.factory.ts`, `armazenamento.module.ts`, `api/src/config/env.validation.ts`, `scripts/deploy/seed-producao.sh`, `api/tests/unit/armazenamento-adaptador.spec.ts`, `deploy-firebase-config.spec.ts`
- Proxy do Render (`TRUST_PROXY=render` = 1 salto) com teste de anti-spoofing de IP no rate limit → `api/src/config/trust-proxy.ts`, `api/tests/unit/rate-limit-ip.spec.ts`
- Migrations no boot condicional (`MIGRAR_NO_BOOT=1` com `DIRECT_URL`), `exec node dist/main.js` e `NODE_OPTIONS=--max-old-space-size=320` (512 MB RAM) → `api/scripts/iniciar-container.sh`, `api/Dockerfile`, `docker-compose.yml`, `docker-compose.prod.yml`, `e2e/docker-compose.e2e.yml`
- Blueprint do Render Free na raiz com segredos em `sync: false` → `render.yaml`
- Front pronto para Vercel (`output` nativo quando `VERCEL=1`, CSP com `https://` e `wss://`, cookies `HttpOnly; Secure; SameSite=Lax`, fallback de `SITE_URL`) e Socket.IO cross-domain unificado em ticket de uso único com renovação na reconexão (corrigindo admin, grupos do Agora e Dia D) → `front/next.config.ts`, `front/src/lib/site.ts`, `front/src/features/chat/actions.ts`, `front/src/features/admin/agora/painel-ao-vivo.tsx`, `front/src/features/agora/painel-grupo-ao-vivo.tsx`, `convite-ao-vivo.tsx`, `front/src/features/contratacoes/checkin-dia-d.tsx`, `front/src/features/dia-d/painel-dia-d.tsx`, `front/.env.example`
- Simulação local S3 + MinIO privado (com limite de 512 MB RAM) e prova ponta a ponta de upload, streaming, HTTP 403 direto no MinIO e remoção → `docker-compose.s3-local.yml`, `scripts/deploy/testar-s3-local.mjs`
- Roteiro executável 24/7 custo zero sem cartão no formato do `deploy-firebase.md` → `docs/deploy-gratis.md`

## Verificação
- build: ok (`api`: `npm run build`; `front`: `npm run build` com `VERCEL=1` e padrão `standalone`)
- testes: 621 passando, 0 falhando (unitários API, 61 suítes)
- extras:
  - integração uploads API (modo `local`, 5 suítes: `foto-perfil`, `portfolio`, `marca-fornecedor`, `chat-anexos`, `agora`) → 57 passando, 0 falhando
  - `front`: `npm run lint` → ok
  - `docker build ./api` → ok
  - `docker compose -f docker-compose.s3-local.yml up -d --build` + `node scripts/deploy/testar-s3-local.mjs` → ok (upload/streaming WebP 200, acesso direto ao bucket MinIO 403, remoção 404, RAM medida `214.3 MiB / 512 MiB`)

## Desvios do pedido
- Dependência adicionada: `@aws-sdk/client-s3` em `api/package.json` (solicitada no item 1).
- No `docker-compose.s3-local.yml`, usada imagem pública `cgr.dev/chainguard/minio:latest` porque `minio/minio` foi removida do Docker Hub pela MinIO; a criação do bucket privado usa a própria imagem da API via `CreateBucketCommand`.
- Adicionado `MIGRAR_NO_BOOT` nos composes existentes (`docker-compose.yml`, `docker-compose.prod.yml`, `e2e/docker-compose.e2e.yml`) para manter o comportamento de migração automática em dev/e2e/VPS após tornar a migração condicional a `MIGRAR_NO_BOOT=1` na imagem.

## Dúvidas
- Nenhuma. Observação operacional já documentada em `docs/deploy-gratis.md`: o ping de 5 min do UptimeRobot em `GET /saude` executa `SELECT 1` no Neon e impede a suspensão automática do banco; conferir no Passo 0 se a cota mensal de compute hours do Neon Free vigente cobre 24/7 ou se convém pausar o monitor fora dos períodos de uso/apresentação.
