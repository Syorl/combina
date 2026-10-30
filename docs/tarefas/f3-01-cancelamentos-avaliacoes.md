# Tarefa f3-01 — Cancelamento de contratação com reembolso e avaliações

Executor: Antigravity

Branch: `tarefa/f3-01-cancelamentos-avaliacoes`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f3-01-cancelamentos-avaliacoes-relatorio.md`.
Leia `docs/especificacao.md` (decisões 5 e 6). Módulos `modules/cancelamentos` e `modules/avaliacoes`;
reuse `PagamentosService`. Em respostas, use `select` com só os campos necessários (veja
`contratacoes/repository/contratacao.select.ts`); nunca devolva usuarioId, e-mail ou motivoStatus de outra pessoa.

## 1. Schema (uma migration nova)
- `Contratacao`: adicionar `canceladoPor` (`ORGANIZADOR | FORNECEDOR`, opcional), `motivoCancelamento` (opcional),
  `canceladaEm` (opcional).
- `Avaliacao` (`avaliacoes`): contratacaoId, autor (`ORGANIZADOR | FORNECEDOR`), nota (int 1–5, com CHECK no banco),
  comentario (até 1000, opcional), criadoEm. Único em (contratacaoId, autor).

## 2. Cancelamento
`POST /contratacoes/:id/cancelar` `{motivo}` (obrigatório, até 500), pelo organizador do evento ou pelo fornecedor
da contratação; outros → 404.
- Só contratação ATIVA e antes da data do evento (depois → 400).
- Organizador: até 7 dias antes da data do evento → reembolso de 100%; menos de 7 dias → 50%.
  Fornecedor: sempre 100%.
- Numa transação: `updateMany` com `status: ATIVA` → CANCELADA (conferir 1 linha; senão 409), grava quem/quando/motivo
  e cria `Pagamento` REEMBOLSO (PAGO, SIMULADO). Calcule com `Prisma.Decimal` (50% arredondado em 2 casas, meio para
  cima), nunca com float.
- `POST /eventos/:id/cancelar` passa a recusar com 409 se o evento tiver contratação ATIVA
  ("cancele as contratações antes").
- Penalidade do fornecedor: `GET /fornecedores` e `GET /fornecedores/:id` passam a mostrar `cancelamentosPeloFornecedor`
  (contagem).

## 3. Avaliações
- `POST /contratacoes/:id/avaliacoes` `{nota, comentario?}`: só as duas partes (outros → 404); o autor é deduzido do
  perfil de quem chama. Só contratação ATIVA (não cancelada) e depois da data do evento; uma por lado (repetida → 409).
- `GET /fornecedores/:id/avaliacoes` (paginado, só fornecedor APROVADO): avaliações feitas por organizadores, com nota,
  comentário, data e só o primeiro nome do organizador.
- Marketplace (`GET /fornecedores` e `/:id`): incluir `notaMedia` (1 casa) e `totalAvaliacoes`.
- Para o fornecedor decidir se aceita uma solicitação: `GET /solicitacoes/:id` visto pelo fornecedor inclui
  `organizador.notaMedia` e `organizador.totalAvaliacoes` (avaliações feitas por fornecedores).
- `GET /contratacoes/:id` inclui as avaliações daquela contratação.

## 4. Ajuste de projeção (segurança)
`GET /solicitacoes/:id` e `GET /solicitacoes/enviadas`, vistos pelo organizador, devolvem `perfilFornecedor` inteiro
(usuarioId, motivoStatus...). Troque por `select` com id, nomeComercial, cidade, uf.

## 5. Testes
- Unitários: cálculo do reembolso (exatamente 7 dias antes, 6 dias e 23 h, valor ímpar como 100,01 → 50,01),
  quem pode cancelar, regras da avaliação.
- Integração: os dois lados cancelam com o reembolso certo; terceiro → 404; cancelamento duplo simultâneo gera um
  reembolso só; avaliação antes da data → 400, depois → 201, repetida → 409, em contratação cancelada → 400; média
  aparece no marketplace. Para "depois da data do evento", altere a data direto no banco de teste pelo Prisma.

## Fora do escopo
Notificações, `front/`, Docker.

## Pronto quando
`npm run build`, `npm test` e `npm run test:integration`
(`DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`) passam em `api/`.
