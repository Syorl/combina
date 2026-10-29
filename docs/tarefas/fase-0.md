# Tarefa fase-0 — Fundação

Branch: `fase-0`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/fase-0-relatorio.md`.

## Contexto
A API (`api/`) já tem auth com JWT: `JwtAuthGuard` em `src/shared/guards/jwt-auth.guard.ts` preenche
`request.usuario = { id, perfil }`. Perfis: `ORGANIZADOR`, `FORNECEDOR`, `ADMIN` (enum `PerfilUsuario`
no `prisma/schema.prisma`). O cadastro público não permite `ADMIN`.

## 1. Autorização por perfil
- Crie o decorator `@Perfis(...perfis)` e o `PerfisGuard` em `src/shared/guards/`.
- O guard lê `request.usuario.perfil` (o `JwtAuthGuard` roda antes) e responde 403
  `"Acesso não permitido para este perfil"` se o perfil não estiver na lista. Rota sem `@Perfis` = liberada.
- Uso esperado: `@UseGuards(JwtAuthGuard, PerfisGuard) @Perfis('ADMIN')`.
- Testes unitários do guard: perfil permitido, perfil negado, rota sem decorator.

## 2. Seed do primeiro admin
- Script `src/scripts/criar-admin.ts` (compilado para `dist/scripts/criar-admin.js`, para rodar dentro do container).
- Lê `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` do ambiente; falha com mensagem clara se faltar algum
  ou se a senha tiver menos de 12 caracteres.
- Idempotente: se o e-mail já existir, não altera nada e informa. Senha com `gerarHashSenha` de `src/shared/utils/senha.ts`.
- Script npm `admin:criar` = `node dist/scripts/criar-admin.js`.
- Documente no README como rodar: `docker compose exec -e ADMIN_NOME=... -e ADMIN_EMAIL=... -e ADMIN_SENHA=... api npm run admin:criar`.
- Não coloque credenciais reais em nenhum arquivo commitado.

## 3. Testes de integração com Postgres real
- Adicione `supertest` e `@types/supertest` como devDependencies.
- No `docker-compose.yml`, serviço `database-test` (mesma imagem `./database`, `profiles: ["test"]`,
  porta `5433:5432`, sem volume, healthcheck igual ao do `database`), com usuário/senha/banco `eventos_test`.
- Config Jest separada para integração (`api/jest.integration.json` ou equivalente), script
  `test:integration`. O `npm test` atual deve continuar rodando só os unitários.
- Antes dos testes: `prisma migrate deploy` em `DATABASE_URL_TEST`; entre testes, limpar as tabelas.
- Cubra o fluxo de auth via HTTP: cadastro, e-mail duplicado (409), login ok/errado, `/auth/me` com e sem token,
  recuperar senha → pegar o token (mock do `MailService`) → redefinir → login com a senha nova.
- Desative o throttler nos testes de integração (sobrescreva o guard no módulo de teste).

## 4. Especificação em aberto
Crie `docs/especificacao.md` com seção "Decisões pendentes" listando, sem responder:
1. Uma conta pode ser organizador e fornecedor ao mesmo tempo?
2. A solicitação vai para um fornecedor escolhido ou fica aberta a vários?
3. Fornecedor precisa de aprovação do admin para aparecer no marketplace?
4. Contratação tem pagamento (simulado)? Total, sinal ou nenhum?
5. Cancelamento: prazos, multa, quem pode cancelar?
6. Avaliação: só após a data do evento? Só o organizador ou os dois lados?

## Fora do escopo
Não crie módulos de domínio (eventos, fornecedores etc.), não mexa no `front/`, não altere a migration existente.

## Pronto quando
- `npm run build` e `npm test` passam em `api/`.
- `docker compose --profile test up -d database-test` e depois `npm run test:integration` (em `api/`) passam.
- Relatório escrito e commitado na branch `fase-0`.
