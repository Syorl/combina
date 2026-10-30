# Tarefa f5-03 — Telas da Fase 5 e deploy de produção (VPS com Docker)

Executor: Sonnet

Branch: `tarefa/f5-03-telas-admin-e-deploy`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f5-03-telas-admin-e-deploy-relatorio.md`.
Leia `docs/especificacao.md` (decisões 11–14) e os relatórios `f5-01-*` e `f5-02-*`.

## 1. API — ligar moderação à auditoria (pequeno)
`ModeracaoService` (decidir denúncia, restaurar avaliação/mensagem) não registra auditoria e chama
`fornecedores.suspender(id, motivo)` sem `adminId`. Registre `ADMIN_DENUNCIA_DECIDIDA` (e restauração, adicionando
o valor no enum se preciso) com o admin como ator e passe o `adminId` na suspensão. Teste de integração.

## 2. Front
- **Denunciar**: botão na página do fornecedor (marketplace), em cada avaliação e em cada mensagem recebida no chat;
  formulário com motivo e descrição; mensagem amigável para 409/429. "Minhas denúncias" no painel.
- Mensagem oculta no chat: "mensagem removida pela moderação"; avaliações ocultas já não vêm da API.
- **Admin**: resumo (`/admin/resumo`) no painel; fila de denúncias (filtros, resumo do alvo, nº de abertas, decidir com
  ação + decisão obrigatória, confirmação); restaurar avaliação/mensagem; usuários (busca, bloquear/desbloquear com
  motivo); auditoria (filtros por ação, ator e período, paginada).
- **Alterar senha** (todos os perfis) usando `POST /auth/alterar-senha`; após sucesso, regravar o cookie com a sessão
  nova. Sessão derrubada (401) → login com aviso "sua sessão expirou".
- Status HTTP 404 real nas páginas de "não encontrado" (hoje saem 200 por causa dos `loading.tsx`): resolva sem
  perder os estados de carregamento onde importam.

## 3. Deploy de produção (VPS Linux com Docker)
- `docker-compose.prod.yml` (ou override): só o **nginx** publica portas (80/443); `api`, `front` e `database` sem
  portas no host. `restart: unless-stopped`, limites de log, healthchecks.
- `infra/nginx`: um domínio; `/` → front, `/socket.io/` → api (Upgrade), cabeçalhos de segurança (HSTS, CSP adequada
  ao Next, X-Content-Type-Options, Referrer-Policy, frame-ancestors), `client_max_body_size` pequeno,
  `X-Forwarded-For` **sobrescrito** com `$remote_addr` (resolve o IP forjável apontado na f1-02), limite de taxa
  básico no nginx para `/auth`.
- HTTPS com Let's Encrypt (certbot em container, renovação automática; primeira emissão documentada).
- `TRUST_PROXY` da API e do front apontando para o nginx; `COOKIE_SEGURO` padrão; `FRONT_URL` = domínio público;
  `SOCKET_URL_PUBLICA` vazio (mesma origem).
- Backup: container/cron com `pg_dump` diário compactado, retenção (ex.: 7 diários + 4 semanais) e script de
  restauração testado localmente.
- `docs/deploy.md`: passo a passo do zero (servidor, DNS, firewall só 22/80/443, usuário não-root, `.env` de produção
  com segredos gerados, primeiro admin, SMTP, atualização, backup/restauração, rollback).
- Sem segredos no repositório; `.env.prod.example` com placeholders.

## Verificação
- `api/`: build, `npm test`, `npm run test:integration` usando **um banco de teste só seu**
  (ex.: `.../eventos_test_sonnet`, crie com `CREATE DATABASE` no `database-test`), porque outro worker pode estar
  usando o `eventos_test`.
- `front/`: build e lint.
- Stack de produção subindo localmente com certificado autoassinado (ou HTTP só para o teste), nginx como única porta,
  login, chat e denúncia funcionando pelo nginx; `curl` mostrando os cabeçalhos de segurança e 404 com status certo.
- Restauração do backup testada num banco vazio.

## Fora do escopo
Contratar servidor/domínio, CI/CD, Redis/várias instâncias (só documentar como evoluir).
