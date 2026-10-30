# Tarefa f4-03 — Equipe do evento (API) + telas de orçamento, tarefas, cronograma e equipe

Executor: Sonnet

Branch: `tarefa/f4-03-equipe-e-telas`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f4-03-equipe-e-telas-relatorio.md`.
Leia `docs/especificacao.md` (decisões 7, 9, 10) e o relatório `f4-01-*`. A checagem de acesso está centralizada em
`EventosService.exigirOrganizadorDono` / `exigirOrganizadorDonoParaEscrita` (usada por orçamento, tarefas e agenda).

## 1. API — equipe
- Migration nova: `MembroEvento` (`membros_evento`): eventoId, usuarioId, status `CONVIDADO | ATIVO | RECUSADO | REMOVIDO`,
  convidadoEm, respondidoEm; único em (eventoId, usuarioId). Limite de 20 membros não removidos por evento.
- `POST /eventos/:id/equipe/convites` `{email}` (só o dono): convida conta de ORGANIZADOR existente.
  **Resposta idêntica (202) exista ou não a conta**, para não revelar quem tem cadastro; não convida a si mesmo nem
  contas de outro perfil (mesma resposta). Gera notificação `CONVITE_EQUIPE` para o convidado.
- `GET /convites` (convites pendentes do usuário), `POST /convites/:id/aceitar`, `POST /convites/:id/recusar`.
- `GET /eventos/:id/equipe` (dono e membros ativos: nome e status; e-mail só para o dono),
  `DELETE /eventos/:id/equipe/:membroId` (dono remove), `POST /eventos/:id/equipe/sair` (membro sai).
- `GET /eventos/equipe` — eventos em que sou membro ativo (projeção: id, nome, data, cidade, uf, status, nome do dono).
- Acesso: crie `exigirAcessoEvento(usuarioId, eventoId, { escrita })` = dono **ou** membro ATIVO e use em tarefas e
  cronograma. Orçamento, gastos, solicitações, contratações, cancelamento do evento e chat continuam **só do dono**.
  Membro removido perde acesso na hora. Sem acesso → 404.
- Tarefa: `responsavelId` opcional (dono ou membro ativo do evento; outro → 400), mantendo o texto livre.
- Testes de integração: membro ativo lê/escreve tarefas e cronograma; membro → 404 no orçamento, nas solicitações,
  nas contratações e no detalhe com pagamentos; convidado não aceito, recusado ou removido → 404; convite para e-mail
  inexistente tem a mesma resposta que para e-mail existente; terceiro não aceita convite alheio (404).

## 2. Front
- Evento (dono): abas ou seções **Orçamento** (teto, tetos por categoria, gasto/saldo com destaque de estouro, gastos
  manuais CRUD), **Tarefas** (checklist com status, prazo, responsável), **Cronograma** (itens do dia em ordem, com os da
  contratação marcados como somente leitura), **Equipe** (convidar por e-mail com a mensagem genérica, lista, remover).
- Membro: lista "Eventos da equipe" no painel; página do evento só com Tarefas e Cronograma; botão "Sair da equipe".
- Convites pendentes no painel com aceitar/recusar; o link da notificação `CONVITE_EQUIPE` aponta para essa página.
- Dinheiro em BRL sem float (reuse `lib/formatar.ts`).

## Verificação
- `api/`: build, `npm test`, `npm run test:integration`; `front/`: build e lint.
- `docker compose up --build -d` healthy; navegador: dono convida outro organizador → aceita → membro edita tarefa e
  vê cronograma, mas não vê orçamento nem contratações (URL direta → 404); dono remove → membro perde acesso.
- Override local não commitado se precisar de portas/sub-rede alternativas.

## Fora do escopo
Chat com a equipe, papéis diferentes entre membros, e-mail de convite.
