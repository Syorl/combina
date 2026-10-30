# Tarefa f6-08 — Avaliação em 5 critérios (oculta), favoritos e cidade por código

Executor: Antigravity

Branch: `tarefa/f6-08-avaliacoes-favoritos`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-08-avaliacoes-favoritos-relatorio.md`.
Regras: `docs/design/combina/funcionalidades-novas.md` — seções de favoritos, comparar propostas, avaliação, selo de
excelência/métricas públicas — e a seção final "Respostas do usuário" (prevalece). Telas: `Avaliar`, `WebAvaliar`,
`AvaliacoesRecebidas`, `WebAvaliacoesRecebidas`, `Favoritos`, `WebFavoritos`, `Propostas`, `WebComparar`.
O Sonnet faz só `front/` em paralelo.

## Escopo
1. **Avaliação em 5 critérios**: qualidade, pontualidade, comunicação, cumpriu a proposta, custo-benefício (1–5 cada);
   nota geral = média (1 casa). Oculta até a outra parte avaliar ou 14 dias após a primeira avaliação; revelação
   simultânea por cron diário idempotente. Só avaliações reveladas contam na média e aparecem. Avaliações antigas
   (nota única) continuam válidas como nota geral, já reveladas. Resposta pública do fornecedor a uma avaliação
   (uma por avaliação), se o design mostrar.
2. **Favoritos** (organizador): `POST/DELETE /favoritos/:fornecedorId`, `GET /favoritos` (paginado, filtro opcional
   `eventoId` do próprio evento), só fornecedor APROVADO; idempotente.
3. **Comparar propostas**: `GET /eventos/:id/propostas/comparar?ids=` (dono do evento; 2–4 propostas ENVIADAS das
   solicitações daquele evento) com os campos que o design compara.
4. `GET /localidades/:codigoIbge` (nome, uf, latitude, longitude).
5. Selo/indicadores públicos que o design mostra nas avaliações recebidas e na loja (ex.: nota por critério,
   % de recomendação), calculados no servidor.

## Testes
Unitários (média por critério, revelação). Integração: avaliação fica oculta para a outra parte e para o público até
revelar; revela quando os dois avaliam e após 14 dias (simule a data no banco); favoritos de outro organizador → não
aparecem; comparar propostas de outro evento → 404. Banco `.../eventos_test`.

## Pronto quando
`npm run build`, `npm test`, `npm run test:integration` passam; relatório lista endpoints e o que mudou nas respostas.
