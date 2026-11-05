# Relatório f7-13-front-push-indicacao-admin
Branch: tarefa/f7-13-front-push-indicacao-admin
Status: concluído

## Feito
- Service worker (`v2`): eventos `push` (notificação com ícone do Combina `/icones/icone-192.png`) e `notificationclick` (validação estrita de URL interna relativa ao site com foco/abertura de aba) → `front/public/sw.js`
- Cliente de Web Push e convite contextual (solicitação de permissão só após clique explícito no convite pós-pedido de orçamento ou no interruptor da conta) → `front/src/features/conta/push-cliente.ts`, `front/src/features/conta/convite-push.tsx`, `front/src/app/organizador/solicitacoes/[id]/page.tsx`
- Canal Push em `/conta/notificacoes` com liga/desliga do aparelho (`POST/DELETE /notificacoes/push/inscricao`, `GET /notificacoes/push/chave-publica`) e coluna de preferência Push por tipo → `front/src/features/conta/form-notificacoes.tsx`, `front/src/features/conta/acoes.ts`, `front/src/app/conta/notificacoes/page.tsx`
- Seção "Convide e ganhe R$ 50" em `/conta` com código, link de cadastro (`?indicacao=`), compartilhamento via Web Share API com fallback de cópia, lista mascarada e status do crédito → `front/src/features/conta/painel-indicacao.tsx`, `front/src/app/conta/page.tsx`, `front/src/types/dominio.ts`
- Painel de métricas do admin (`GET /admin/metricas`) com seletor de período (`30d`, `90d`, `12m`), cartões de KPI, gráficos SVG de evolução e barras de categorias/cidades → `front/src/features/admin/painel-metricas.tsx`, `front/src/app/painel/page.tsx`, `front/src/app/admin/metricas/page.tsx`
- Testes E2E cobrindo liga/desliga de push em `/conta/notificacoes`, seção de indicação em `/conta` e painel de métricas do admin com troca de período → `e2e/testes/push-indicacao-admin.spec.ts`
- Chaves VAPID de desenvolvimento geradas no `.env` local (não versionado). Como gerar: `npx --prefix api web-push generate-vapid-keys --json` ou `node -e "const c=require('crypto').createECDH('prime256v1');c.generateKeys();console.log('VAPID_PUBLICA='+c.getPublicKey('base64url')+'\nVAPID_PRIVADA='+c.getPrivateKey('base64url'))"`

## Verificação
- build: ok (`npm run build` em `front/`)
- testes: 3 cenários E2E em `e2e/testes/push-indicacao-admin.spec.ts`
- extras: `npm run lint` em `front/` → 0 erros

## Desvios do pedido
- A leitura de `?indicacao=` e envio de `codigoIndicacao` no formulário de cadastro (`app/auth`, `@modal/(.)auth`, `features/auth`) ficaram pendentes conforme instrução do pedido ("No cadastro, só acrescente a leitura de `?indicacao=` depois que a f7-10 estiver na `main`; até lá, deixe registrado no relatório"), pois a `f7-10` ainda não foi mesclada na `main`.

## Dúvidas
- Assim que a `f7-10` estiver na `main`, basta ler `searchParams.indicacao` no cadastro e repassar `codigoIndicacao` ao endpoint `POST /auth/cadastro` (e acrescentar o passo final de cadastro com `?indicacao=` no spec E2E).
