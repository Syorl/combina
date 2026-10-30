# Tarefa f6-15 — Ajustes de API para as telas de ocorrência e mudança de data

Executor: Antigravity

Branch: `tarefa/f6-15-ajustes-ocorrencias-mudanca-data`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-15-ajustes-ocorrencias-mudanca-data-relatorio.md`.
Achados do Sonnet ao fazer o front (relatório parcial `f6-14-front-data-ocorrencias-relatorio.md`, branch
`tarefa/f6-14-front-data-ocorrencias`):

1. `GET /ocorrencias/:id` dá 404 para ADMIN: o admin deve ver qualquer ocorrência (as partes continuam só as suas;
   terceiros 404).
2. Listagens que faltam: `GET /ocorrencias` (minhas, paginado, filtro status; organizador e fornecedor) e
   `GET /fornecedores/pedidos-mudanca-data` (pendentes e respondidos do fornecedor) + `GET` do pedido por id para o
   fornecedor dono.
3. `GET /admin/ocorrencias` e a fila do admin passam a trazer o histórico (linha do tempo) e os pagamentos/valor
   congelado da contratação.

Testes de integração para cada item (inclui terceiro → 404). Banco `.../eventos_test`.
`npm run build`, `npm test`, `npm run test:integration` passam.
