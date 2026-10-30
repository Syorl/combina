# Tarefa f5-01 — Denúncias e moderação

Executor: Antigravity

Branch: `tarefa/f5-01-denuncias-moderacao`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f5-01-denuncias-moderacao-relatorio.md`.
Leia `docs/especificacao.md` (decisão 11). Módulos `modules/denuncias` e `modules/moderacao`.
O Sonnet faz auditoria/e-mail em paralelo noutra branch: no `schema.prisma` só acrescente no fim (e o mínimo de
linhas de relação), para o conflito ser trivial. Não mexa em `auth`, guards, `main.ts` nem no `MailService`.

## 1. Schema (uma migration nova)
- `Denuncia` (`denuncias`): denuncianteId, alvo `PERFIL_FORNECEDOR | AVALIACAO | MENSAGEM`, alvoId (uuid), motivo
  (enum `SPAM | CONTEUDO_OFENSIVO | FRAUDE | INFORMACAO_FALSA | OUTRO`), descricao (até 1000, opcional),
  status `ABERTA | PROCEDENTE | ARQUIVADA`, decisao (texto, opcional), decididaPorId (opcional), decididaEm, criadoEm.
  Índice em (status, criadoEm) e (alvo, alvoId).
- `Avaliacao` e `Mensagem`: campo `ocultadaEm` (opcional).

## 2. Denunciar (qualquer usuário autenticado)
`POST /denuncias` `{alvo, alvoId, motivo, descricao?}` → 201.
- PERFIL_FORNECEDOR: só fornecedor APROVADO (o que aparece no marketplace); não pode denunciar a si mesmo.
- AVALIACAO: avaliação visível de fornecedor aprovado; não pode denunciar a própria.
- MENSAGEM: só de conversa da qual o denunciante participa e que não seja dele.
- Alvo inexistente ou fora dessas regras → 404. Mesma pessoa com denúncia ABERTA para o mesmo alvo → 409.
  Limite: 10 denúncias por usuário por dia (429).
`GET /denuncias/minhas` (paginado; status e decisão, sem dados do alvo além do tipo).

## 3. Moderação (só ADMIN)
- `GET /admin/denuncias` (paginado, filtros status/alvo; ABERTA primeiro) com um resumo do alvo (nome comercial;
  nota+comentário; texto da mensagem) e quantas denúncias abertas o alvo tem.
- `POST /admin/denuncias/:id/decidir` `{acao: OCULTAR | SUSPENDER_FORNECEDOR | ARQUIVAR, decisao}` (decisão obrigatória):
  OCULTAR só para AVALIACAO/MENSAGEM (seta `ocultadaEm`); SUSPENDER_FORNECEDOR só para PERFIL_FORNECEDOR (reusar a
  suspensão existente de `admin/fornecedores`, com a notificação); ARQUIVAR para qualquer. Procedente/arquivada fecha
  **todas** as denúncias abertas do mesmo alvo, numa transação. Denúncia já decidida → 409.
- `POST /admin/moderacao/avaliacoes/:id/restaurar` e `.../mensagens/:id/restaurar` (desfaz a ocultação).
- `GET /admin/resumo`: contagens (usuários por perfil, fornecedores por status, eventos ativos, contratações ativas,
  denúncias abertas).

## 4. Efeitos da ocultação
- Avaliação oculta some de `GET /fornecedores/:id/avaliacoes` e não entra na `notaMedia`/`totalAvaliacoes`
  (marketplace e reputação do organizador).
- Mensagem oculta: no histórico do chat (`GET /solicitacoes/:id/mensagens`) volta com `texto: null` e `ocultada: true`
  (o front mostra "mensagem removida pela moderação"). Não alterar o gateway além disso.

## 5. Testes
Integração: cada regra de alvo do §2 (incluindo denunciar mensagem de conversa alheia → 404); 409 de duplicada; admin
decide e fecha todas as abertas do alvo; não-admin → 403 na moderação; avaliação oculta sai da média; mensagem oculta
volta sem texto; restaurar volta ao normal.

## Fora do escopo
Auditoria, e-mail, `front/`, Docker.

## Pronto quando
`npm run build`, `npm test` e `npm run test:integration`
(`DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`) passam em `api/`.
