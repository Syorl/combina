# Tarefa f3-02 — Notificações dentro da plataforma

Executor: Antigravity

Branch: `tarefa/f3-02-notificacoes`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f3-02-notificacoes-relatorio.md`.
Módulo `modules/notificacoes`. Só notificações dentro da plataforma (sem e-mail, sem tempo real).

## 1. Schema (uma migration nova)
`Notificacao` (`notificacoes`): usuarioId (destinatário), tipo (enum abaixo), titulo (120), mensagem (500),
link (caminho relativo do front, ex.: `/organizador/solicitacoes/<id>`), lidaEm (opcional), criadoEm.
Índice em (usuarioId, lidaEm, criadoEm).

## 2. Quando gerar (tipo → destinatário)
- `SOLICITACAO_RECEBIDA` → fornecedor; `SOLICITACAO_RECUSADA` e `PROPOSTA_RECEBIDA` → organizador;
  `SOLICITACAO_CANCELADA`, `PROPOSTA_ACEITA` e `PROPOSTA_RECUSADA` → fornecedor.
- `CONTRATACAO_CANCELADA` → a outra parte (com o valor do reembolso na mensagem, quando for o organizador).
- `FORNECEDOR_APROVADO`, `FORNECEDOR_REJEITADO`, `FORNECEDOR_SUSPENSO` → fornecedor (com o motivo).
Crie a notificação **dentro da mesma transação** da ação quando ela já usa transação; nas demais, logo depois
de gravar. Um `NotificacoesService.notificar(...)` usado pelos outros módulos. Texto da mensagem montado no servidor;
nunca inclua e-mail ou dados de terceiros além do nome do evento/fornecedor.
Use os caminhos de página que já existem em `front/src/app` (só leia, não altere o front).

## 3. Endpoints (qualquer usuário autenticado, só as próprias)
- `GET /notificacoes` (paginado, filtro `naoLidas=true`), mais recentes primeiro.
- `GET /notificacoes/contagem` → `{ naoLidas }`.
- `POST /notificacoes/:id/lida` (de outro usuário → 404; já lida → 204 sem mudar).
- `POST /notificacoes/lidas` (marca todas as do usuário).

## 4. Testes
Unitários do service; integração: cada ação do fluxo gera a notificação certa para o destinatário certo,
usuário B não lê nem marca a de A (404), contagem bate depois de marcar.

## Fora do escopo
E-mail, push, WebSocket, `front/`, Docker.

## Pronto quando
`npm run build`, `npm test` e `npm run test:integration`
(`DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`) passam em `api/`.
