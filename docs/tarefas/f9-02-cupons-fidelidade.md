# Tarefa f9-02 — Cupons do fornecedor e cartão fidelidade (sem pagamento real)

Executor: Sonnet

Branch: `tarefa/f9-02-cupons-fidelidade` (a partir da `main`; faça `git merge` de `tarefa/f8-01-api-agora-nucleo` já no início — sua migration tem de vir DEPOIS das do Agora; e de `tarefa/f8-04-front-agora-cliente` quando tiver relatório, para o carrinho)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-02-cupons-fidelidade-relatorio.md`. API e front.

**Cupons do fornecedor**
- Campos:
  - código (gerado ou escolhido, de 4 a 16 caracteres A–Z/0–9);
  - desconto em % ou em valor fixo;
  - mínimo do pedido;
  - validade;
  - limite total de usos e limite por cliente;
  - onde vale: Agora, propostas ou ambos.
- Na compra:
  - no Agora, o cliente aplica o cupom no carrinho;
  - em contratações, o cupom vale sobre o valor da proposta aceita.
- O desconto é sempre calculado no servidor.
- O uso fica registrado e é atômico: o limite nunca é ultrapassado, mesmo com duas compras ao mesmo tempo.

**Cartão fidelidade (Agora)**
- O fornecedor ativa e escolhe a regra, por exemplo "a cada 5 pedidos concluídos, R$ 15 de desconto" ou "10% no próximo".
- O cliente vê os selos do cartão na loja e no acompanhamento do pedido, com uma animação ao ganhar um selo.

**Indicação**
- Já existe o modelo `Indicacao`. Ligue-o ao Agora: quem indica ganha um cupom da plataforma quando o indicado conclui o primeiro pedido.
- É simbólico, sem dinheiro real.

**Painéis**
- Fornecedor: cupons ativos, quantas vezes foram usados e quanto de desconto deram.
- Admin: visão geral de cupons e possibilidade de desativar um cupom abusivo.

**Segurança**
- Não é possível adivinhar cupons privados: throttle na validação e mensagem igual para "não existe" e "expirado".
- Sem mass assignment.

**Verificação**
- API: build, test e test:integration, incluindo um teste de concorrência no limite de usos.
- Front: build e lint.
- E2E: o fornecedor cria um cupom e o cliente aplica no carrinho do Agora.
