# Tarefa f2-02 — Solicitações, propostas e contratação com pagamento simulado

Executor: Antigravity

Branch: `tarefa/f2-02-solicitacoes-propostas-contratacoes`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f2-02-solicitacoes-propostas-contratacoes-relatorio.md`.
Leia antes `docs/especificacao.md`. Mesma estrutura de módulos da f2-01, em `modules/solicitacoes`,
`modules/propostas`, `modules/contratacoes` e `modules/pagamentos`. Reuse `PaginacaoDto`.

## 1. Schema (uma migration nova)
- `Solicitacao` (`solicitacoes`): eventoId, perfilFornecedorId, servicoId (opcional), mensagem (texto),
  status `PENDENTE | RESPONDIDA | RECUSADA | CANCELADA | CONTRATADA`, motivoRecusa (opcional), datas. Índices em
  (perfilFornecedorId, status) e (eventoId).
- `Proposta` (`propostas`): solicitacaoId, valor `Decimal(12,2)`, descricao, validaAte (timestamptz),
  status `ENVIADA | ACEITA | RECUSADA | SUBSTITUIDA`, datas. Índice em solicitacaoId.
- `Contratacao` (`contratacoes`): propostaId **único**, eventoId, perfilFornecedorId, valor `Decimal(12,2)`
  (copiado da proposta), status `ATIVA | CANCELADA`, datas.
- `Pagamento` (`pagamentos`): contratacaoId, tipo `PAGAMENTO | REEMBOLSO`, valor `Decimal(12,2)`,
  status `PAGO`, modo `SIMULADO`, criadoEm. (REEMBOLSO será usado na Fase 3.)

## 2. Regras e endpoints
Solicitações:
- ORGANIZADOR `POST /solicitacoes` `{eventoId, fornecedorId, servicoId?, mensagem}`: evento próprio, ATIVO e com data
  futura; fornecedor APROVADO; serviço, se informado, pertence a esse fornecedor e está ativo. Erros de evento/fornecedor/
  serviço inexistentes ou de outro dono → 404. Já existe solicitação PENDENTE ou RESPONDIDA para o mesmo evento e
  fornecedor → 409.
- ORGANIZADOR `GET /solicitacoes/enviadas` (paginado, filtro `eventoId`); FORNECEDOR `GET /solicitacoes/recebidas` (paginado).
- `GET /solicitacoes/:id`: só o organizador dono do evento ou o fornecedor destinatário; outros → 404.
  O fornecedor vê nome, data, cidade, uf e convidados do evento e o nome do organizador — **nunca o e-mail**.
- ORGANIZADOR `POST /solicitacoes/:id/cancelar` (se PENDENTE ou RESPONDIDA; propostas ENVIADA viram RECUSADA).
- FORNECEDOR `POST /solicitacoes/:id/recusar` `{motivo?}` (se PENDENTE ou RESPONDIDA).

Propostas:
- FORNECEDOR `POST /solicitacoes/:id/propostas` `{valor, descricao, validaAte}`: solicitação dirigida a ele, PENDENTE ou
  RESPONDIDA, fornecedor ainda APROVADO; valor > 0; validaAte futura e até a data do evento. A proposta ENVIADA anterior
  vira SUBSTITUIDA e a solicitação vira RESPONDIDA (na mesma transação).
- `GET /solicitacoes/:id/propostas`: só as duas partes.
- ORGANIZADOR `POST /propostas/:id/recusar`.
- ORGANIZADOR `POST /propostas/:id/aceitar` (sem corpo): proposta ENVIADA e não vencida, evento ATIVO e futuro, fornecedor
  APROVADO. **Numa transação:** proposta → ACEITA, solicitação → CONTRATADA, cria `Contratacao` ATIVA e `Pagamento`
  (PAGAMENTO, valor total, PAGO, SIMULADO). Duas aceitações simultâneas da mesma proposta: só uma vence e a outra recebe
  409. Faça a troca de status com `updateMany` filtrando `status: ENVIADA` e confira que afetou 1 linha.

Pagamentos: `PagamentosService` só com o modo simulado. Se `PAGAMENTO_MODO` for diferente de `simulado`, a API não sobe
(erro claro na inicialização).

Contratações:
- `GET /contratacoes` (paginado): o organizador vê as dos seus eventos e o fornecedor vê as dele.
- `GET /contratacoes/:id`: só as duas partes, com os pagamentos; outros → 404.

## 3. Testes
- Unitários das regras de status.
- Integração cobrindo o fluxo completo (evento → fornecedor aprovado → solicitação → proposta → aceite → contratação
  com pagamento) e pelo menos: organizador B e fornecedor C não veem nada do par A↔fornecedor (404); fornecedor não
  aceita proposta (403); solicitação para fornecedor PENDENTE → 404; aceite duplo simultâneo (`Promise.all`) gera uma
  contratação só; corpo com `valor` ou `status` no aceite → 400.
- O banco de teste fica em `DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`
  (`docker compose --profile test up -d database-test`).

## Fora do escopo
Cancelamento de contratação e reembolso, avaliações (Fase 3), notificações, `front/`, Docker.

## Pronto quando
- `npm run build`, `npm test` e `npm run test:integration` passam em `api/`.
- Relatório lista endpoints, migration e as transições de status implementadas.
