# Tarefa f6-11 — Mudar a data, ocorrências com custódia, substitutos e ajustes

Executor: Antigravity

Branch: `tarefa/f6-11-data-ocorrencias-substitutos`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-11-data-ocorrencias-substitutos-relatorio.md`.
Regras: `docs/design/combina/funcionalidades-novas.md` — mudar a data, fornecedor cancelou (substitutos), ocorrências —
e a seção final "Respostas do usuário" (prevalece). Telas: `AlterarData`, `WebAlterarData`, `Cancelamento`,
`WebFornecedorCancelou`, `Ocorrencia`, `AcompanharOcorrencia`, `WebOcorrencias`, `WebAdminFila`.
O Sonnet faz só `front/` em paralelo.

## 1. Mudar a data do evento
Organizador propõe nova data futura; cada fornecedor com contratação ATIVA/PRE_RESERVADA responde (disponível sem
custo / disponível com custo extra / indisponível) com prazo de resposta (use a recomendação do documento); a data só
muda quando todos responderam e o organizador confirma (aceitando os custos extras, que viram ajuste no saldo).
Fornecedor indisponível: o organizador escolhe cancelar aquele serviço sem multa ou manter a data. Notificações e
auditoria. Agenda do fornecedor atualizada.

## 2. Ocorrências (custódia)
Organizador **ou** fornecedor abre ocorrência sobre uma contratação até 7 dias após o evento (tipo, descrição,
evidências em texto; anexos ficam para depois), a outra parte responde, a moderação decide: liberar ao fornecedor,
reembolso integral ao organizador ou acordo parcial (%). Enquanto aberta, congela o repasse: implemente o gancho
`temOcorrenciaAberta` da f6-03. Linha do tempo (histórico) visível às duas partes; decisão no admin com auditoria;
ocorrências entram na fila de moderação do admin. Uma ocorrência aberta por contratação.

## 3. Substitutos quando o fornecedor cancela
`GET /contratacoes/:id/substitutos`: fornecedores aprovados da mesma categoria que atendem a cidade do evento e têm a
data livre, com diferença de preço; `POST /contratacoes/:id/pedir-substitutos` cria solicitações para os escolhidos
reaproveitando os dados (marcadas como urgentes).

## 4. Ajustes pendentes
- `GET /fornecedores` (lista) inclui até 3 fotos públicas por fornecedor (elimina N+1 do front); uma consulta só.
- Capacidade da agenda: validar 1–50 na API.
- `POST /avaliacoes/:id/resposta` por quem não é o fornecedor da contratação → **404** (não 403).

## Testes
Integração: mudança de data com 2 fornecedores (um com custo extra, um indisponível); ocorrência congela e a decisão
libera/reembolsa corretamente (simule datas); terceiro → 404 em tudo; prazo de 7 dias; substitutos respeitam raio,
categoria e agenda. Banco `.../eventos_test`.

## Pronto quando
`npm run build`, `npm test`, `npm run test:integration` passam; relatório com endpoints e estados.
