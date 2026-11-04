# Tarefa f6-19 — API: estado de "silenciar conversa"

Executor: Antigravity

Branch: `tarefa/f6-19-api-silenciar-estado`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-19-api-silenciar-estado-relatorio.md`.

O front não sabe se a conversa já está silenciada (achado da f6-17). Inclua `silenciada: boolean` (para quem pede)
em `GET /solicitacoes/:id` e em `GET /solicitacoes/:id/mensagens` (ou uma rota `GET /solicitacoes/:id/silenciar`
que devolve o estado). Só as partes da conversa; terceiros → 404. Teste de integração cobrindo silenciar →
estado true → reativar → false, e terceiro → 404. Banco `.../eventos_test`.
`npm run build`, `npm test`, `npm run test:integration` passam.
