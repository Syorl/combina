# Relatório f9-02-cupons-fidelidade
Branch: tarefa/f9-02-cupons-fidelidade
Status: parcial (falta ligar cupom/fidelidade ao `POST /agora/pedidos`, que ainda não existe na f8-01)

## Feito
- Merge de `f8-01` (schema do Agora) e `f8-04` (carrinho). Migration `20261106014859_cupons_fidelidade` vem depois das do Agora; inclui CHECKs (valor > 0, % ≤ 90, `usos_totais <= limite_total`) e a ação de auditoria `ADMIN_CUPOM_DESATIVADO`.
- Modelos `Cupom`, `UsoCupom`, `FidelidadeAgora`, `ResgateFidelidade`; `Indicacao.cupomAgoraEm`.
- API (`api/src/modules/cupons/`):
  - fornecedor: criar (código escolhido ou gerado), listar com usos e desconto dado, pausar/ativar;
  - cliente: `POST /cupons/validar` (throttle 10/min; mesma mensagem para inexistente, vencido, outra loja ou escopo errado) e `GET /cupons/meus`;
  - admin: `GET /admin/cupons` e `POST /admin/cupons/:id/desativar` (fornecedor não reativa);
  - fidelidade: regra do fornecedor, selos do cliente, resgate atômico.
- `consumir(tx, …)` trava o cupom (`FOR UPDATE`) antes de conferir limites: total e por cliente não estouram sob concorrência. Desconto sempre do servidor; total mínimo R$ 1,00.
- Proposta: `POST /propostas/:id/aceitar` aceita `codigoCupom`; desconto sai do valor da contratação, sinal/saldo recalculados, uso registrado na mesma transação.
- Indicação: cron por minuto dá cupom pessoal de R$ 10 (Agora, 60 dias) ao indicador quando o indicado conclui o 1º pedido; idempotente.
- Front: campo de cupom no carrinho do Agora, cartão fidelidade (selos com animação) na loja e no acompanhamento, `/fornecedor/cupons` (cupons + cartão), `/admin/cupons`.

## Verificação
- build API e front: ok; lint front: ok
- unit: 396 passando
- integração (banco eventos_test_sonnet): novo `cupons-fidelidade.spec.ts` 10/10 (inclui concorrência no limite total e por cliente, fidelidade em paralelo, IDOR, indicação); suíte completa 409 passando, 2 falhas: `data-ocorrencias-substitutos` (fuso, já falhava) e `confianca-contratos` (timeout de hook; passa isolada, 9/9)
- e2e: fornecedor criou o cupom pela tela; o cliente aplicou via API (R$ 80 → R$ 72). O carrinho completo do Agora não foi testado: falta o cardápio/pedidos da API do Agora.

## Desvios do pedido
- `criarPedido` (front) já envia `codigoCupom`, mas `POST /agora/pedidos` ainda não existe. Ao implementá-lo (f8-01/02/03), chamar dentro da transação do pedido: `CuponsService.consumir(tx, clienteId, {codigo, contexto:'AGORA', perfilFornecedorId, base: subtotal, pedidoAgoraId})` e `FidelidadeService.resgatar(tx, clienteId, perfilId, base, pedidoAgoraId)`, guardando o desconto no total.
- Sem notificação ao indicador (exigiria novo `TipoNotificacao`).

## Dúvidas
- Cupom da plataforma de indicação fixo em R$ 10: valor simbólico, mudar se preferirem.
