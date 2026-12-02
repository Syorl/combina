# Relatório f11-02
Branch: tarefa/f11-02-deploy-firebase
Status: concluído

## Feito
- Adaptador de armazenamento `ARMAZENAMENTO=local|gcs` (com validação de caminho, streaming e testes unitários) integrado aos 5 serviços de upload e ao gerador de imagens demo → `api/src/shared/armazenamento/*`, `api/src/modules/{portfolio,chat,conta,agora}/service/*`, `api/src/scripts/imagens-demo.ts`, `api/tests/unit/armazenamento-adaptador.spec.ts`
- Health check `/saude` (junto com `/health`), `TRUST_PROXY=cloudrun`, origens múltiplas em CORS/WS (`CORS_ORIGENS_EXTRAS`), `DIRECT_URL` para migrations no Neon e validação de `ARMAZENAMENTO`/`GCS_BUCKET` → `api/src/health.controller.ts`, `api/src/config/{trust-proxy,env.validation}.ts`, `api/src/main.ts`, `api/src/modules/chat/gateway/socket-io.adapter.ts`, `api/prisma.config.ts`, `api/tests/unit/deploy-firebase-config.spec.ts`
- Front pronto para Firebase App Hosting (Next.js 16 suportado via adapter oficial + `output: 'standalone'`), cabeçalhos de segurança e CSP dinâmica liberando `https://`/`wss://` da API e OpenStreetMap, cookie de sessão configurável (`COOKIE_SESSAO_NOME`, `__session` no Plano B) e `NEXT_PUBLIC_SOCKET_URL` no painel ao vivo → `front/next.config.ts`, `front/src/lib/config.ts`, `front/src/features/admin/agora/painel-ao-vivo.tsx`
- Arquivos Firebase/Cloud Run e scripts de deploy (API Cloud Run com `min-instances 0`, `session-affinity`, `timeout 3600`, Plano B front Cloud Run + Hosting, migrations e seed de produção) → `firebase.json`, `firebase.planob.json`, `.firebaserc.example`, `front/apphosting.yaml`, `api/cloudbuild.yaml`, `scripts/deploy/{api,migrar,seed-producao,front-planob}.sh`
- Roteiro executável do zero para agente de IA (Passo 0 até smoke test dos 5 fluxos, Neon + alternativa Cloud SQL, Secret Manager, `DEMO_HABILITADA`, rollback e teardown) → `docs/deploy-firebase.md`

## Verificação
- build: API `npm run build` ok; Front `npm run build` (Next 16.4.6) e `npm run lint` ok; `docker build` de `api` e `front` ok
- testes: unitários API 56 suites / 579 passando, 0 falhando; integração (`eventos_test_argon`) 45/47 suites (482/492 testes) passando — todas as suites de upload (`portfolio`, `foto-perfil`, `marca-fornecedor`, `chat-anexos`, `agora`) e `demo` passaram; 2 suites pré-existentes da `main` (`orcamento-tarefas-agenda.spec.ts` e `agenda-pacotes.spec.ts`) falharam por data fixa `2026-11-20` no passado frente ao relógio atual (`2026-12-02`)
- extras: `bash -n scripts/deploy/*.sh` ok (4 scripts); stack isolada `combina-e2e-argon` com `ARMAZENAMENTO=local` validada (`/saude`, `/health`, `/api/saude`, headers CSP e upload/download WebP ponta a ponta) e encerrada

## Desvios do pedido
- Adicionada dependência `@google-cloud/storage` em `api/package.json` para a implementação oficial do adaptador `gcs` (com ADC nativo no Cloud Run).
- Adicionado `firebase.planob.json` e `scripts/deploy/front-planob.sh` como fallback pronto caso o App Hosting encontre bloqueio no build do Next 16.

## Dúvidas
- Nenhuma. Todos os passos que exigem conta/cartão/login do usuário estão marcados no roteiro `docs/deploy-firebase.md`.
