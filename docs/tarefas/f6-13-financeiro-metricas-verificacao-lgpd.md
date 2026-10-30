# Tarefa f6-13 — Financeiro, métricas, selo Verificado, criar evento em 5 etapas, fila do admin e LGPD

Executor: Antigravity

Branch: `tarefa/f6-13-financeiro-metricas-verificacao-lgpd` (a partir da `main` com a f6-11)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-13-financeiro-metricas-verificacao-lgpd-relatorio.md`.
Regras: `docs/design/combina/funcionalidades-novas.md` (financeiro, métricas, selo verificado, criar evento em 5
etapas, dashboard, conta/LGPD, fila de moderação) e "Respostas do usuário". Telas: `Financeiro`/`WebFinanceiro`,
`Metricas`/`WebMetricas`, `Verificacao`/`WebVerificacao`, `Evento1`, `CriarEvento`, `Evento3`, `Evento4`, `Evento5`,
`WebCriarEvento`, `Dashboard`/`WebDashboard`, `Conta`/`WebConta`, `WebAdmin`, `WebAdminFila`.

## Escopo
1. **Financeiro do fornecedor**: saldo em custódia, a repassar (com datas), repassado, reembolsado; extrato paginado
   a partir dos pagamentos existentes (sem tabela duplicada); filtros por período.
2. **Métricas do fornecedor**: visualizações da loja (contador agregado por dia, sem guardar quem viu; não contar o
   próprio dono; deduplicar por sessão de forma leve), pedidos recebidos, taxa de resposta, conversão em contratação,
   tempo médio de resposta, nota — por período.
3. **Selo Verificado**: fornecedor envia pedido com os dados que o design pede (sem upload de documento nesta tarefa:
   só campos de texto e o requisito de ≥ 3 fotos com descrição); admin aprova/recusa com motivo; selo aparece na loja.
4. **Criar evento em 5 etapas**: os campos novos do design (identidade, planejamento, necessidades por categoria,
   equipe, revisão) com rascunho salvo por etapa; o que já existe continua compatível.
5. **Dashboard do evento**: endpoint agregado (progresso, contagem, próximos passos, pendências financeiras) se o que
   existe não bastar.
6. **Fila unificada do admin**: denúncias + ocorrências + pedidos de verificação + fornecedores pendentes, com
   prioridade (use a recomendação do documento) e filtros.
7. **LGPD**: `POST /conta/exportar-dados` (JSON com os dados do próprio usuário) e `POST /conta/excluir` (confirma
   senha; anonimiza dados pessoais e mantém registros de contratação/auditoria; bloqueia se houver contratação ativa
   ou ocorrência aberta, explicando).
8. **Ajustes**: `favorito: boolean` em `GET /fornecedores` e `/fornecedores/:id` para organizador logado; valores em
   dinheiro de `GET /eventos/:id/propostas/comparar` como **string decimal** (igual às outras rotas), nunca float.

## Testes
Integração cobrindo cada item, incluindo: métricas não contam o dono; extrato de outro fornecedor → 404; exclusão de
conta anonimiza e impede login; exportação só dos próprios dados; não-admin → 403 na fila. Banco `.../eventos_test`.

## Pronto quando
`npm run build`, `npm test`, `npm run test:integration` passam; relatório com endpoints.
