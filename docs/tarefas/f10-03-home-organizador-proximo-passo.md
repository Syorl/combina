# Tarefa f10-03 — Home do organizador orientada ao próximo passo

Executor: (definido no despacho)

Branch: `tarefa/f10-03-home-organizador-proximo-passo` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f10-03-home-organizador-proximo-passo-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U3) e auditoria `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`.

## Contexto e Problema

Na auditoria de usabilidade (f9-06), constatou-se que o painel do organizador (`/painel`) exibe apenas uma listagem fria de eventos e orçamentos recentes. O organizador precisa escanear várias seções para descobrir o que precisa da sua atenção imediata (ex.: sinal com vencimento hoje, propostas prontas para comparação, confirmação de local), exigindo memorização e esforço cognitivo (H6).

## O que fazer

1. **Cartão de destaque no topo da home do organizador ("Cartão Próximo Passo"):**
   - Um card visualmente proeminente com fundo sutil e borda contrastante posicionado logo abaixo do cumprimento inicial.
   - Apresentar a ação mais urgente e prioritária do momento:
     - "Pague o sinal de R$ 9.900,00 até às 18h para garantir a data com o Buffet Arte Gourmet."
     - "Você tem 3 propostas novas para o Casamento. Clique para comparar lado a lado."
     - "Faltam 15 dias para o evento e o cronograma ainda não possui horários definidos."
   - Botão de ação direta de largura total no mobile com verbo de ação claro (ex.: "Pagar sinal agora", "Comparar propostas").
2. **Priorização dinâmica de pendências:**
   - Ordem de prioridade:
     1. Pagamentos de sinal ou parcelas pendentes com prazo próximo.
     2. Novas propostas recebidas aguardando resposta do cliente.
     3. Pedidos do Agora confirmados que precisam de acompanhamento.
     4. Checklist inicial para novos eventos criados.
3. **Estado quando não houver urgências:**
   - Card reconfortante: "Tudo em dia para seus próximos eventos! Que tal pesquisar atrações musicais?" com atalho para o marketplace.

## Pronto quando

- O cartão de próximo passo aparece no topo de `/painel` quando houver ações prioritárias.
- Totalmente responsivo (em 375 px e 1280 px).
- `npm run build` e `npm test` passando em `front/`.
