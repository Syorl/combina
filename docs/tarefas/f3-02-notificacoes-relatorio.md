# Relatório f3-02-notificacoes
Branch: tarefa/f3-02-notificacoes
Status: concluído

## Feito
- Migration `20261030003435_notificacoes` com tabela `notificacoes`, enum `TipoNotificacao`, índices em `(usuario_id, lida_em, criado_em)` e CASCADE → `api/prisma/schema.prisma`, `api/prisma/migrations/20261030003435_notificacoes/migration.sql`
- Módulo `notificacoes` com endpoints `GET /notificacoes`, `GET /notificacoes/contagem`, `POST /notificacoes/:id/lida` e `POST /notificacoes/lidas` → `api/src/modules/notificacoes/*`
- Disparo de notificações em solicitações (`SOLICITACAO_RECEBIDA`, `SOLICITACAO_RECUSADA`, `SOLICITACAO_CANCELADA`) → `api/src/modules/solicitacoes/service/solicitacoes.service.ts`
- Disparo de notificações em propostas (`PROPOSTA_RECEBIDA`, `PROPOSTA_ACEITA`, `PROPOSTA_RECUSADA`) com suporte a cliente transacional → `api/src/modules/propostas/service/propostas.service.ts`
- Disparo de notificação em cancelamento (`CONTRATACAO_CANCELADA` notificando a contraparte e incluindo reembolso quando organizador) → `api/src/modules/cancelamentos/service/cancelamentos.service.ts`
- Disparo de notificações em moderação de fornecedores (`FORNECEDOR_APROVADO`, `FORNECEDOR_REJEITADO`, `FORNECEDOR_SUSPENSO`) incluindo motivo → `api/src/modules/fornecedores/service/fornecedores.service.ts`
- Testes unitários do serviço de notificações e atualização dos mocks nos serviços dependentes → `api/tests/unit/notificacoes.service.spec.ts`, `api/tests/unit/*.spec.ts`
- Testes de integração HTTP cobrindo todas as regras de notificações, paginação, filtros, isolamento e disparos ponta a ponta → `api/tests/integration/notificacoes.spec.ts`

## Verificação
- build: ok
- testes: 113 unitários passando (0 falhando); 60 de integração passando (0 falhando)
- extras: `npm run test:integration` (com DATABASE_URL_TEST) → 5 suítes, 60 testes passando

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
