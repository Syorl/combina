# Tarefa f4-01 — Orçamento, tarefas e cronograma do evento

Executor: Antigravity

Branch: `tarefa/f4-01-orcamento-tarefas-agenda`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f4-01-orcamento-tarefas-agenda-relatorio.md`.
Leia `docs/especificacao.md` (decisões 9 e 10). Módulos `modules/orcamento`, `modules/tarefas`, `modules/agenda`.
Nesta tarefa, só o ORGANIZADOR dono do evento acessa (outros → 404). A equipe virá numa tarefa seguinte, então
**centralize a checagem** num único método (ex.: `EventosService.exigirOrganizadorDono(usuarioId, eventoId)`) usado
pelos três módulos, para depois ser trocado por "dono ou membro" num lugar só.
Rotas aninhadas em `/eventos/:eventoId/...` com `ParseUUIDPipe`. Use `select` nas respostas.

## 1. Schema (uma migration nova)
- `Orcamento` (`orcamentos`): eventoId único, teto `Decimal(12,2)`.
- `OrcamentoCategoria` (`orcamento_categorias`): orcamentoId, categoria (`CategoriaServico`), teto `Decimal(12,2)`;
  único em (orcamentoId, categoria).
- `GastoManual` (`gastos_manuais`): eventoId, descricao (200), categoria (`CategoriaServico`), valor `Decimal(12,2)` > 0,
  data (date), criadoEm.
- `Tarefa` (`tarefas`): eventoId, titulo (120), descricao (opcional), prazo (opcional), responsavel (texto livre, 120,
  opcional — vira vínculo com membro na tarefa de equipe), status `PENDENTE | EM_ANDAMENTO | CONCLUIDA`, ordem (int), datas.
- `ItemCronograma` (`itens_cronograma`): eventoId, inicio (timestamptz), fim (opcional, ≥ inicio), atividade (200),
  local (opcional), observacao (opcional).

## 2. Endpoints
Orçamento:
- `PUT /eventos/:id/orcamento` `{teto, categorias?: [{categoria, teto}]}` (substitui as categorias).
- `GET /eventos/:id/orcamento` → teto, gasto total, saldo, e por categoria: teto (se houver), gasto, saldo.
  Gasto = contratações ATIVAS do evento (categoria do serviço da solicitação; sem serviço → OUTROS) + gastos manuais.
  Somas com `Decimal`, nunca float. Saldo negativo é permitido (mostra estouro).
- `POST/GET /eventos/:id/gastos`, `PATCH/DELETE /eventos/:id/gastos/:gastoId`.
Tarefas: `POST/GET /eventos/:id/tarefas` (filtro status), `PATCH/DELETE /eventos/:id/tarefas/:tarefaId`.
Cronograma: `POST/GET /eventos/:id/cronograma`, `PATCH/DELETE /eventos/:id/cronograma/:itemId`.
`GET` do cronograma inclui também as contratações ATIVAS do evento como itens somente leitura
(nome do fornecedor e serviço, na data do evento), marcados `origem: "CONTRATACAO"`.
Em evento CANCELADO: leitura permitida, escrita → 400.
Item de outro evento na URL (ex.: tarefa do evento B em `/eventos/A/tarefas/:id`) → 404.

## 3. Testes
Unitários do cálculo do orçamento (contratação cancelada não conta; categoria sem teto; estouro) e das regras.
Integração: organizador B → 404 em tudo do evento de A; id de item de outro evento → 404; fornecedor → 403;
somas corretas com valores como 0,10 + 0,20.

## Fora do escopo
Equipe, chat, `front/`, Docker. (O Sonnet está fazendo o chat em paralelo, numa outra branch; não mexa em
`solicitacoes` além do necessário para ler a categoria.)

## Pronto quando
`npm run build`, `npm test` e `npm run test:integration`
(`DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`) passam em `api/`.
