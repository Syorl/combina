# Relatório f5-03-telas-admin-e-deploy
Branch: tarefa/f5-03-telas-admin-e-deploy
Status: concluído

## Feito
- **API (moderação + auditoria):** `ModeracaoService` registra `ADMIN_DENUNCIA_DECIDIDA` (ator = admin; detalhes com ação, alvo e status, sem o texto da decisão) e `ADMIN_MODERACAO_RESTAURADA` (valor novo no enum, migration `20261030210000`), e passa o `adminId` à suspensão (gera também `ADMIN_FORNECEDOR_SUSPENSO`). Teste de integração novo.
- **Migration quebrada em banco novo (achado importante):** `20261030015419_denuncias_moderacao` (f5-01) altera `mensagens`, tabela criada só em `20261030120000` (chat); num banco vazio o `migrate deploy` falhava (P3009), o que quebraria o deploy do zero. Corrigi sem renomear: o `ALTER` da migration antiga virou `ALTER TABLE IF EXISTS … ADD COLUMN IF NOT EXISTS` e a migration nova `20261030190000_mensagens_ocultada_em` cria a coluna depois do chat (no-op onde já existe). Validado com banco novo (todas as migrations + 136 testes).
- **Front:** Denunciar (perfil do fornecedor, cada avaliação e cada mensagem do outro lado no chat; motivo + descrição; 409/429/404 em mensagens amigáveis), "Minhas denúncias" (`/denuncias`), mensagem oculta aparece como "mensagem removida pela moderação". Admin: resumo no painel, fila de denúncias (`/admin/denuncias`: filtros, resumo do alvo, nº de abertas, decisão com ação + texto obrigatórios e confirmação, restaurar), usuários (`/admin/usuarios`: busca, bloquear com motivo/desbloquear), auditoria (`/admin/auditoria`: filtros por ação, autor e período, paginada). Alterar senha (`/conta/senha`) regrava o cookie com a sessão nova. Sessão derrubada (401) leva ao login com "Sua sessão expirou".
- **404 com status real:** removi os `loading.tsx` de `admin/`, `organizador/` e `fornecedor/` (eles faziam a resposta começar antes do `notFound()`); mantive o estado de carregamento nas listas de eventos e de fornecedores com `<Suspense>`. Medido pelo nginx: 404 para id inválido, evento e contratação inexistentes; 200 nas listas.
- **Deploy** (`docs/deploy.md`): `docker-compose.prod.yml` (só nginx com 80/443; api/front/banco sem portas; `restart: unless-stopped`; logs 3×10 MB; healthchecks; sub-rede e IPs fixos para o `TRUST_PROXY`), `infra/nginx` (um domínio; `/` → front, `/socket.io/` → api com Upgrade; HSTS, CSP para Next, nosniff, Referrer-Policy, Permissions-Policy, frame-ancestors; corpo máx. 1 MB; `X-Forwarded-For` sobrescrito com `$remote_addr`; limite de taxa geral e de POST em `/auth/`; IP/Host desconhecido recusado no TLS; redirect fixo para o domínio), Let's Encrypt com certbot em container (renovação 2×/dia; nginx recarrega a cada 6 h; `scripts/prod/primeira-emissao.sh` com `STAGING=1` para ensaio), `infra/backup` (pg_dump diário `.sql.gz` com `gzip -t`, semanal aos domingos, retenção 7+4, `restaurar.sh` só em banco vazio), `.env.prod.example` (placeholders; `.env.prod` e `backups/` no `.gitignore`).

## Verificação
- api: build ok; `npm test` 176 passando; `test:integration` 136 passando (10 suítes) em **banco só meu**, recriado do zero (`eventos_test_sonnet`).
- front: build e lint ok.
- Stack de produção local (compose `-p prodtest`, `DOMINIO=host.docker.internal`, certificado autoassinado, portas 8080/8443): só o nginx publica portas; cabeçalhos de segurança presentes; HTTP → 301; IP direto recusado; `POST /auth/login` repetido leva a 429 do nginx. No navegador, só pelo nginx: login (cookie `HttpOnly; Secure; SameSite=Lax`), criar evento, solicitar orçamento, **chat em tempo real por wss** nos dois sentidos, denúncia de mensagem, admin decide OCULTAR (mensagem fica oculta, auditoria registra), bloqueia usuário (login volta com mensagem genérica), auditoria filtrada, alterar senha (a sessão que trocou segue; a outra cai com o aviso; senha nova entra).
- Backup: `backup.sh` gerou o arquivo; `restaurar.sh` restaurou num banco vazio com as mesmas contagens (usuários, eventos, mensagens, auditoria, denúncias, migrations) e com o trigger de imutabilidade; recusou banco com dados e arquivo corrompido; retenção manteve 7 diários; cron agendado `15 3 * * *`.

## Desvios do pedido
- `X-Forwarded-Host`/`Host` com `$http_host` (não `$host`): sem a porta o Next recusava as Server Actions ("x-forwarded-host does not match origin") quando o site roda em porta diferente de 443. Em produção (443) não muda nada.
- O redirect HTTP → HTTPS usa `https://${DOMINIO}` fixo (evita open redirect por Host forjado), então o teste local com porta não padrão não usa esse redirect.
- Teste local usou `THROTTLE_AUTH_LIMITE=100` (o limite de 5/min da API atrapalha vários logins seguidos); a variável está no compose e no `.env.prod.example`, comentada.
- Substituí o exemplo `infra/nginx/chat-socket.conf.example` pela configuração real.

## Dúvidas
- Certificado real e DNS não foram testados aqui (sem domínio/servidor); o script tem modo `STAGING=1` e a seção 4 do guia descreve o ensaio.
- A CSP precisa de `'unsafe-inline'` em script/style porque o Next injeta inline; endurecer exigiria nonces (middleware do Next).
- O compose fixa `172.30.0.0/24`; se colidir com outra rede do servidor, trocar sub-rede, IPs e `TRUST_PROXY` juntos (documentado).
- Backups ficam no mesmo servidor por padrão; o guia manda copiar para fora (rsync/S3).
- Migration f5-01 foi editada para ser idempotente (única forma de não quebrar bancos já migrados e consertar bancos novos); bancos que já a aplicaram não são afetados.
