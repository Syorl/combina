# Relatório f3-01-cancelamentos-avaliacoes
Branch: tarefa/f3-01-cancelamentos-avaliacoes
Status: concluído

## Feito
- Migration `20261030000638_cancelamentos_avaliacoes` com campos de cancelamento em `Contratacao` e tabela `Avaliacao` com CHECK (nota 1..5) e UNIQUE(contratacaoId, autor) → `api/prisma/schema.prisma`, `api/prisma/migrations/20261030000638_cancelamentos_avaliacoes/migration.sql`
- Módulo `cancelamentos` com endpoint `POST /contratacoes/:id/cancelar` (reembolso 100% ou 50% via Prisma.Decimal com arredondamento ROUND_HALF_UP, concorrência atômica via updateMany com status ATIVA) → `api/src/modules/cancelamentos/*`, `api/src/modules/pagamentos/service/pagamentos.service.ts`
- Bloqueio de cancelamento de evento com 409 quando há contratação ativa → `api/src/modules/eventos/service/eventos.service.ts`, `api/src/modules/eventos/repository/eventos.repository.ts`
- Módulo `avaliacoes` com `POST /contratacoes/:id/avaliacoes` e `GET /fornecedores/:id/avaliacoes` (paginado, exibindo apenas o primeiro nome do organizador) → `api/src/modules/avaliacoes/*`
- Métricas e penalidade no marketplace: `cancelamentosPeloFornecedor`, `notaMedia` (1 casa decimal) e `totalAvaliacoes` em `GET /fornecedores` e `GET /fornecedores/:id` → `api/src/modules/fornecedores/repository/fornecedores.repository.ts`
- Exibição de `organizador.notaMedia` e `organizador.totalAvaliacoes` em `GET /solicitacoes/:id` quando visto pelo fornecedor → `api/src/modules/solicitacoes/service/solicitacoes.service.ts`
- Projeção segura de `perfilFornecedor` em solicitações (sem `usuarioId`, `statusAprovacao` ou `motivoStatus`) → `api/src/modules/solicitacoes/repository/solicitacoes.repository.ts`, `api/src/modules/propostas/service/propostas.service.ts`
- Testes unitários e de integração HTTP cobrindo cancelamentos, reembolsos, restrições e avaliações → `api/tests/unit/cancelamentos.service.spec.ts`, `api/tests/unit/avaliacoes.service.spec.ts`, `api/tests/integration/cancelamentos-avaliacoes.spec.ts`

## Verificação
- build: ok
- testes: 103 unitários passando (0 falhando); 45 de integração passando (0 falhando)
- extras: `npm run test:integration` (com DATABASE_URL_TEST) → 4 suítes, 45 testes passando

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
