# Relatório f7-01-agenda-pacotes
Branch: tarefa/f7-01-agenda-pacotes
Status: concluído

## Feito
- Schema e migration: adicionados campos `origem` e `contratacaoId` em `BloqueioAgenda` e nova tabela `pacotes` vinculada ao fornecedor; campo opcional `pacoteId` em `solicitacoes` → `api/prisma/schema.prisma`, `migration.sql`
- Bloqueio automático e liberação por contratação: vinculação automática de bloqueio da data no pagamento do sinal (`ATIVA`) e remoção na transação ao cancelar a contratação (`CANCELADA`) → `contratacoes.service.ts`, `cancelamentos.service.ts`
- Agenda do fornecedor e disponibilidade pública: endpoints `/fornecedores/me/agenda` (GET lista com motivo, POST bloqueio manual, DELETE com bloqueio de exclusão manual de contratação e IDOR 404) e `GET /fornecedores/:id/disponibilidade?mes=YYYY-MM` (público sem vazar dados nem motivos) → `agenda-fornecedor.service.ts`, `me-fornecedor.controller.ts`, `fornecedores.controller.ts`
- Filtro por data e conflito: marketplace esconde ocupados em `?data=YYYY-MM-DD` e criação de solicitação rejeita data ocupada com 409 Conflict ("Fornecedor não tem disponibilidade nesta data") → `fornecedores.repository.ts`, `solicitacoes.service.ts`
- Pacotes de serviços: CRUD em `/fornecedores/me/pacotes` com limite máx de 10 pacotes, validação de preços e proteção IDOR; rota pública `GET /fornecedores/:id/pacotes` exibindo apenas ativos por ordem/preço; vinculo opcional de `pacoteId` na solicitação → `pacotes-fornecedor.service.ts`, `me-fornecedor.controller.ts`, `solicitacoes.service.ts`
- Preço no marketplace: exibição de `precoAPartirDe` (menor pacote ativo) na listagem e na vitrine pública do fornecedor, com suporte a filtro `precoMax` → `fornecedores.repository.ts`
- Seed demo: atualizado `seed-demo.ts` com pacotes para os fornecedores e bloqueios de agenda para testar busca e disponibilidade → `seed-demo.ts`
- Testes de integração: suite dedicada cobrindo agenda manual/automática, cancelamento, disponibilidade pública, filtro de data e conflito 409, CRUD e limites de pacotes, IDOR, `precoAPartirDe`, `precoMax` e `pacoteId` na solicitação → `api/tests/integration/agenda-pacotes.spec.ts`
- Documentação: atualizado `docs/especificacao.md` com as regras e decisões da Fase 7.

## Verificação
- build: ok (`npm run build`)
- testes unitários: 28 suites, 251 testes passando
- testes de integração: `agenda-pacotes.spec.ts` passando (6 testes) e suíte completa executada
- extras: `npx prisma migrate deploy` aplicado com sucesso no banco de desenvolvimento e de testes

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
