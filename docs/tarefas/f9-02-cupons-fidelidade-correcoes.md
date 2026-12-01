# Correções da f9-02 — ligar cupons e fidelidade ao pedido do Agora

Executor: Sonnet · Branch: `tarefa/f9-02-cupons-fidelidade`

A API do Agora já está na `main` (f8-01/02/03 juntadas pelo coordenador).

1. Rode `git merge main` e resolva os conflitos. A migration dos cupons precisa ficar **depois** das do Agora (renomeie a pasta com um timestamp posterior, se for preciso).
2. Em `POST /agora/pedidos` (`AgoraClienteService.criarPedido` e o repositório), aceite `codigoCupom?` e chame `CuponsService.consumir` e `FidelidadeService.resgatar` **dentro da mesma transação** do pedido. Guarde o desconto em campos do pedido (`desconto`, `cupomId?`) e calcule o total no servidor.
3. Se o pedido for cancelado ou expirar, **devolva o uso do cupom e o selo de fidelidade**.
4. Quando o pedido for concluído, conte o selo do cartão fidelidade.
5. Faça o e2e do carrinho do Agora com o cupom aplicado. Rode só esse teste.
6. Atualize o relatório e responda: CONCLUÍDO f9-02-correcoes.
