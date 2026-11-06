# Correções f8-02 — falta a avaliação dos itens (adendo f8-07)

Executor: Antigravity2 · Branch: `tarefa/f8-02-api-agora-grupo` (a mesma)

Na branch não há nada de `AvaliacaoItem`. A parte da f8-02 no adendo `docs/tarefas/f8-07-avaliacao-itens.md` não foi feita.

1. Rode `git merge tarefa/f8-01-api-agora-nucleo`. O modelo `AvaliacaoItem` já está lá, no commit 6534d8d. Não crie outro modelo.
2. Implemente a seção "f8-02 (Antigravity2), na API" do adendo:
   - `POST /agora/pedidos/:id/avaliar-itens` e `POST /contratacoes/:id/avaliar-itens`:
     - só quem comprou pode avaliar, e só itens que estavam naquele pedido ou contratação;
     - o autor é o usuário logado;
     - duplo-cego junto com a avaliação geral.
   - Agregados no cardápio do Agora, na loja e nos serviços/pacotes:
     - média, total, os 3 últimos comentários (primeiro nome + inicial);
     - selos "Mais pedido" e "Favorito da galera".
   - `GET /fornecedor/avaliacoes-itens`:
     - por item, com tendência de 30 dias, piores primeiro;
     - comentários com filtro;
     - `POST .../:id/responder`, uma resposta por avaliação, com até 500 caracteres.
   - Notificação `AVALIACAO_ITEM_CRITICA` para nota ≤ 2.
   - Admin: ocultar uma avaliação de item.
3. Testes:
   - IDOR: avaliar um item que não comprou; responder uma avaliação de outro fornecedor;
   - duplo-cego;
   - agregados.
4. Atualize o relatório e responda: CONCLUÍDO f8-02-api-agora-grupo-correcoes.
