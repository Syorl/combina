# Tarefa f0-01 — Testes de integração e especificação

Executor: Antigravity

Branch: `tarefa/f0-01-testes-integracao`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f0-01-testes-integracao-relatorio.md`.

A parte de segurança e Docker da Fase 0 fica com o Claude (`PerfisGuard`, script do primeiro admin,
serviço `database-test` no compose). Você faz o restante abaixo.

## 1. Testes de integração com Postgres real
- Adicione `supertest` e `@types/supertest` como devDependencies.
- Config Jest separada para integração (`api/jest.integration.json` ou equivalente), script
  `test:integration`. O `npm test` atual deve continuar rodando só os unitários.
- O banco vem de `DATABASE_URL_TEST`. Antes dos testes: `prisma migrate deploy` nessa URL;
  entre testes, limpar as tabelas. Se `DATABASE_URL_TEST` não estiver definida, falhar com mensagem clara.
- Cubra o fluxo de auth via HTTP: cadastro, e-mail duplicado (409), login ok/errado, `/auth/me` com e sem token,
  recuperar senha → pegar o token (mock do `MailService`) → redefinir → login com a senha nova.
- Desative o throttler nos testes de integração (sobrescreva o guard no módulo de teste).
- Para rodar localmente enquanto o serviço do compose não existe: `npx prisma dev` e use a URL TCP exibida.

## 2. Especificação em aberto
Crie `docs/especificacao.md` com seção "Decisões pendentes" listando, sem responder:
1. Uma conta pode ser organizador e fornecedor ao mesmo tempo?
2. A solicitação vai para um fornecedor escolhido ou fica aberta a vários?
3. Fornecedor precisa de aprovação do admin para aparecer no marketplace?
4. Contratação tem pagamento (simulado)? Total, sinal ou nenhum?
5. Cancelamento: prazos, multa, quem pode cancelar?
6. Avaliação: só após a data do evento? Só o organizador ou os dois lados?

## Fora do escopo
Áreas do Claude (ver `AGENTS.md`), módulos de domínio novos, `front/`, a migration existente.

## Pronto quando
- `npm run build`, `npm test` e `npm run test:integration` passam em `api/`.
- Relatório escrito e commitado na branch da tarefa.
