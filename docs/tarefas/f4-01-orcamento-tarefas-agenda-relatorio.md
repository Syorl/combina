# Relatório f4-01-orcamento-tarefas-agenda
Branch: tarefa/f4-01-orcamento-tarefas-agenda
Status: concluído

## Feito
- Migration `20261030011345_orcamento_tarefas_agenda` com tabelas `orcamentos`, `orcamento_categorias`, `gastos_manuais`, `tarefas` e `itens_cronograma` → `api/prisma/schema.prisma`, `api/prisma/migrations/20261030011345_orcamento_tarefas_agenda/migration.sql`
- Centralização da checagem de organizador dono em `EventosService.exigirOrganizadorDono` e `exigirOrganizadorDonoParaEscrita` → `api/src/modules/eventos/service/eventos.service.ts`
- Módulo `orcamento`: endpoints `PUT/GET /eventos/:id/orcamento` (cálculo com Decimal, tetos, gastos de contratações ativas e manuais, saldo e estouro) e CRUD de `gastos` → `api/src/modules/orcamento/*`
- Módulo `tarefas`: endpoints `POST/GET /eventos/:id/tarefas` (com filtro de status e ordenação) e `PATCH/DELETE /eventos/:id/tarefas/:tarefaId` → `api/src/modules/tarefas/*`
- Módulo `agenda`: endpoints `POST/GET /eventos/:id/cronograma` (incluindo contratações ativas na data do evento como somente leitura com origem CONTRATACAO) e `PATCH/DELETE /eventos/:id/cronograma/:itemId` com validação de `fim >= inicio` → `api/src/modules/agenda/*`
- Testes unitários para cálculo do orçamento (contratações ativas/canceladas, precisão decimal, estouro), tarefas e agenda → `api/tests/unit/orcamento.service.spec.ts`, `api/tests/unit/tarefas.service.spec.ts`, `api/tests/unit/agenda.service.spec.ts`
- Testes de integração HTTP cobrindo permissões (403 fornecedor, 404 organizador B, 404 item de outro evento, 400 escrita em evento cancelado), somas 0.10 + 0.20 e CRUDs completos → `api/tests/integration/orcamento-tarefas-agenda.spec.ts`

## Verificação
- build: ok
- testes: 138 unitários passando (0 falhando); 69 de integração passando (0 falhando)
- extras: `npm run test:integration` (com DATABASE_URL_TEST) → 6 suítes, 69 testes passando

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
