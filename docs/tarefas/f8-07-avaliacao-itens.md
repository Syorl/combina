# Adendo f8-07 — Avaliação dos itens (todos os fornecedores)

Este adendo **não tem branch própria**: entra nas tarefas que já estão em andamento, como indicado abaixo.
Objetivo:
- o cliente vê quais itens são bons (isso atrai pedidos);
- o fornecedor recebe críticas e elogios por item.

## Regra

- **Quando avaliar:** depois da avaliação geral, o cliente pode dar de 1 a 5 estrelas para **cada item** que recebeu, com comentário opcional (até 280 caracteres). É opcional e item por item: dá para pular.
  - **Combina Agora:** os itens de um `PedidoAgora` CONCLUIDO, ou seja, os `ItemPedidoAgora` → `ItemAgora`.
  - **Contratações normais:** o `Servico` e/ou o `Pacote` da solicitação que virou contratação, depois do evento, no mesmo momento da avaliação atual.
- **Quem pode avaliar:** só quem comprou. É uma avaliação por item por pedido/contratação (unique). O autor é sempre o usuário logado, nunca um id vindo do corpo.
- **Quando aparece:** fica oculta enquanto a avaliação geral daquele pedido/contratação estiver oculta (duplo-cego). É revelada junto com ela.
- **No item, para todos:**
  - média e total de avaliações;
  - selo "Mais pedido" (top 3 em quantidade do fornecedor nos últimos 30 dias);
  - selo "Favorito da galera" (nota ≥ 4,7 com ≥ 5 avaliações);
  - os 3 comentários mais recentes, mostrando só o primeiro nome e a inicial do autor.
- **Cardápio e serviços:** é possível ordenar por "mais bem avaliados".
- **Painel do fornecedor "Críticas e elogios":**
  - nota por item e a tendência (últimos 30 dias contra os 30 anteriores);
  - os itens com pior nota primeiro;
  - todos os comentários, com filtro por item e por estrelas;
  - resposta pública a um comentário (uma por avaliação, até 500 caracteres);
  - notificação quando um item recebe nota ≤ 2.
- **Admin:** pode ocultar uma avaliação de item abusiva, da mesma forma que já faz com as avaliações atuais.

## Quem faz o quê

- **f8-01 (Antigravity), no schema:**
  - modelo `AvaliacaoItem` (`itemAgoraId?`, `servicoId?`, `pacoteId?`, `pedidoAgoraId?`, `contratacaoId?`, `autorId`, `nota` Int 1–5, `comentario?`, `resposta?`, `respondidaEm?`, `ocultadaEm?`, `criadoEm`);
  - CHECK: exatamente um alvo (item/serviço/pacote) e exatamente uma origem (pedido/contratação);
  - unique por (origem, alvo);
  - índices por alvo;
  - novo `TipoNotificacao` `AVALIACAO_ITEM_CRITICA`.
  - Se o commit do schema já saiu, faça outro commit e escreva no relatório "SCHEMA PRONTO 2: <hash>".
- **f8-02 (Antigravity2), na API:**
  - `POST /agora/pedidos/:id/avaliar-itens` e `POST /contratacoes/:id/avaliar-itens`, com `{ itens: [{ alvoId, nota, comentario? }] }`;
  - agregados (média, total, selos, comentários) no cardápio do Agora, na loja e nos serviços/pacotes;
  - `GET /fornecedor/avaliacoes-itens` (o painel) e `POST .../:id/responder`;
  - testes: IDOR (avaliar item que não comprou), duplo-cego, agregados.
- **f8-04 (OpusDesign):** estrelas e selos nos itens do cardápio, "mais bem avaliados" e os comentários do item. Depois da avaliação de 10 segundos, um passo opcional "E os itens?" com estrelas por item.
- **f8-05 (Sonnet):** aba **"Críticas e elogios"** no painel do fornecedor, conforme a regra acima.
- **f8-06:** as estrelas por serviço/pacote na avaliação de contratação que já existe (organizador) e na loja do fornecedor.
