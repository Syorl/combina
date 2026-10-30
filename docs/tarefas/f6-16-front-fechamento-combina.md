# Tarefa f6-16 — Fechamento do front do Combina: concluir a f6-14 e telas da f6-13

Executor: Sonnet

Branch: continue em `tarefa/f6-14-front-data-ocorrencias` (já tem a parte inicial) e faça tudo nela.
Siga o protocolo em `AGENTS.md`. Atualize o relatório `docs/tarefas/f6-14-front-data-ocorrencias-relatorio.md`.
**Só `front/`.** O Antigravity está fazendo em paralelo a f6-15 (admin vê ocorrência, listagens de ocorrências e de
pedidos de mudança de data, histórico na fila): use essas rotas se já estiverem na `main`
(`git merge main` na sua branch quando o relatório `f6-15-*` aparecer); se não, deixe a chamada pronta e anote.

## 1. Concluir a f6-14 (o que ficou em "Falta")
Páginas `/ocorrencias/:id` (linha do tempo, valor congelado, responder) e `/admin/ocorrencias` (fila + decidir) com
item no menu do admin; ligações: "Abrir ocorrência" e substitutos na contratação, "Mudar a data" no evento, pedidos de
mudança de data no painel do fornecedor.

## 2. Telas da API f6-13 (relatório `f6-13-financeiro-metricas-verificacao-lgpd-relatorio.md`)
- Fornecedor: **Financeiro** (resumo e extrato), **Métricas** (gráficos simples e acessíveis, com tabela equivalente),
  **Selo Verificado** (pedido e status; selo na loja). Registrar visualização da loja (`POST /fornecedores/:id/visualizacoes`)
  uma vez por sessão.
- Organizador: **criar evento em 5 etapas** com rascunho salvo por etapa e revisão; **dashboard do evento** usando
  `GET /eventos/:id/dashboard` (mantenha a jornada da f6-10); coração usando `favorito` da API (remova a consulta extra).
- Admin: **fila unificada** com prioridade e filtros (denúncias, ocorrências, verificações, fornecedores pendentes).
- Conta: **exportar dados** (baixar o JSON) e **excluir conta** (confirmação com senha, aviso do que é anonimizado e
  do bloqueio por contrato ativo).

## Verificação
`front/`: build e lint. Stack local com `seed:demo`: fluxo de ocorrência até a decisão do admin; criar evento nas 5
etapas; financeiro e métricas do fornecedor; pedir e aprovar o selo; exportar dados; excluir conta de teste.
