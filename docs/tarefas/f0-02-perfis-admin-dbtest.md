# Tarefa f0-02 — Autorização por perfil, primeiro admin e banco de teste

Executor: Sonnet

Branch: `tarefa/f0-02-perfis-admin-dbtest`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f0-02-perfis-admin-dbtest-relatorio.md`.

## 1. Autorização por perfil
- Decorator `@Perfis(...perfis)` e `PerfisGuard` em `api/src/shared/guards/`.
- O guard lê `request.usuario.perfil` (o `JwtAuthGuard` roda antes) e responde 403
  `"Acesso não permitido para este perfil"` se o perfil não estiver na lista. Rota sem `@Perfis` = liberada.
- Uso: `@UseGuards(JwtAuthGuard, PerfisGuard) @Perfis('ADMIN')`. Exporte os dois para os módulos usarem.
- Testes unitários: perfil permitido, negado, rota sem decorator.

## 2. Primeiro admin
- `api/src/scripts/criar-admin.ts` (compila para `dist/scripts/criar-admin.js`), script npm `admin:criar`.
- Lê `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA`; falha com mensagem clara se faltar algum ou se a senha tiver < 12 caracteres.
- Idempotente: e-mail já existente → não altera nada e informa. Hash com `gerarHashSenha`.
- README: `docker compose exec -e ADMIN_NOME=... -e ADMIN_EMAIL=... -e ADMIN_SENHA=... api npm run admin:criar`.
- Nenhuma credencial real em arquivo commitado.

## 3. Banco de teste no compose
- Serviço `database-test`: build `./database`, `profiles: ["test"]`, porta `5433:5432`, sem volume,
  healthcheck igual ao do `database`, usuário/senha/banco `eventos_test` (via `environment`, não `.env`).
- Documente no README: `docker compose --profile test up -d database-test` e a URL
  `postgresql://eventos_test:eventos_test@localhost:5433/eventos_test` para `DATABASE_URL_TEST`.

## Pronto quando
- `npm run build` e `npm test` passam em `api/`.
- `docker compose --profile test up -d database-test` sobe healthy.
- `docker compose up --build -d` continua subindo `database` e `api` healthy, e o script do admin roda dentro do container.
