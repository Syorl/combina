# Tarefa f7-28 — Bug: o rascunho apaga campos já preenchidos no assistente de evento

Executor: Argon

Branch: `tarefa/f7-28-front-rascunho-campos` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-28-front-rascunho-campos-relatorio.md`. **Só `front/`.**

Os relatórios da f7-17 e da f7-25 registram que, no assistente de evento (e no pedido de orçamento no celular), a
página **atualiza depois de salvar o rascunho e zera campos** (data, mensagem) nos primeiros milissegundos — os
testes e2e só contornaram repetindo a digitação. Para o usuário, isso é perder o que digitou.

- Ache a causa (provável: `router.refresh()`/revalidação depois da Server Action do rascunho remontando os campos não
  controlados, ou `key` mudando; veja `front/src/lib/rascunho.ts`, `features/eventos/assistente-evento.tsx` e os
  componentes novos de data/hora da f7-21).
- Corrija na causa: o que a pessoa digitou nunca é sobrescrito por um valor antigo vindo do servidor; foco e posição
  do cursor preservados.
- Remova dos testes e2e os contornos de "repetir até assentar" (`fluxo.spec`) e prove que passam sem eles, em 375 e
  1280 px.

Verificação: build e lint; `npm run e2e` verde.
