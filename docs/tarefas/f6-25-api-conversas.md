# Tarefa f6-25 — API: caixa de conversas (aba "Conversas")

Executor: Antigravity

Branch: `tarefa/f6-25-api-conversas` (a partir da `main` com a f6-21)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-25-api-conversas-relatorio.md`.
O usuário quer uma aba de **Conversas** (como no OLX/WhatsApp). Hoje só existe o chat dentro de cada solicitação
(`GET /solicitacoes/:id/mensagens`); falta a lista.

## Escopo
- `GET /conversas?cursor=&busca=&filtro=todas|nao-lidas|arquivadas`: conversas do usuário logado (como organizador,
  como fornecedor e como membro da equipe com acesso ao chat), ordenadas pela última mensagem. Cada item:
  `solicitacaoId`, outra parte (nome, foto/logo), evento (nome, data), status da solicitação, última mensagem
  (prévia curta, autor, data), `naoLidas` (número), `silenciada`, `arquivada`. Paginação por cursor, sem N+1
  (uma consulta agregada ou poucas em lote).
- `GET /conversas/nao-lidas` → `{ total }` para o selo da aba.
- `POST /conversas/:solicitacaoId/lida` marca como lida até a última mensagem (por usuário).
  `POST/DELETE /conversas/:solicitacaoId/arquivar`.
- Tempo real: ao chegar mensagem nova, o socket já existente emite também `conversa:atualizada` (solicitacaoId,
  prévia, naoLidas) para as partes.
- Leitura por usuário (não por mensagem): tabela `conversas_leitura` (usuarioId, solicitacaoId, lidaAte, arquivada),
  única no par. Terceiros → 404 em tudo. A prévia nunca vaza mensagem que o usuário não poderia ler no chat.

## Ajustes da revisão da f6-21
- `ViaCepService`: o cache em memória não tem limite; limite a ~5.000 entradas (descartar as mais antigas).
- `POST /localidades/bairros`: qualquer conta cria nomes que aparecem no autocomplete público. Só aceite o bairro se
  o Nominatim o encontrar dentro da cidade **ou** se vier de uma consulta de CEP (ViaCEP) daquela cidade; senão 422.
  Com `GEOCODIFICACAO_ATIVA=false` (testes), mantenha o comportamento atual.

## Testes
Integração: lista só as conversas do usuário, ordenação, contagem de não lidas sobe com mensagem nova e zera ao
marcar lida, arquivar/desarquivar, terceiro → 404, equipe sem acesso ao chat não vê. Banco `.../eventos_test`.
`npm run build`, `npm test`, `npm run test:integration` passam.
