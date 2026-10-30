# Tarefa f6-09 — Front: proposta com sinal, pagamento, contratação confirmada e agenda do fornecedor

Executor: Sonnet

Branch: `tarefa/f6-09-front-sinal-agenda`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-09-front-sinal-agenda-relatorio.md`.
API pronta: relatório `f6-03-sinal-custodia-agenda-relatorio.md` (pré-reserva 48 h, `pagar-sinal`, `pagar-saldo`, recibo
CMB, custódia, crédito do organizador, agenda/bloqueios/capacidade/disponibilidade). Regras: `funcionalidades-novas.md`
e "Respostas do usuário". **Só `front/`** (o Antigravity mexe na API).
Telas: `SolicitacaoRecebida`/`WebSolicitacaoRecebida` (fornecedor define o % do sinal), `Pedidos`, `PropostaDetalhe`,
`WebPedidos`, `Pagamento`/`WebPagamento`, `Contratado`, `Agenda`/`WebAgenda`, `FornecedorPainel`, `Dashboard`,
`Orcamento`/`WebOrcamento` (sinal pago/saldo a pagar), `CancelarServico`/`WebCancelarServico` (reembolso sobre o pago).

## Escopo
- Proposta com sinal (30–50%, padrão 40%) e prévia dos valores; detalhe da proposta mostrando sinal, saldo e vencimento.
- Aceite → contagem regressiva da pré-reserva (48 h) → pagar sinal (Pix ou cartão **simulados**: a tela de cartão é só
  visual e **nenhum dado de cartão sai do navegador** — o BFF envia só `forma`); recibo CMB; crédito do organizador
  aplicado e mostrado. Pagar saldo até o vencimento.
- Contratação confirmada, estados (pré-reservada/expirada/ativa/cancelada) e valores em custódia/repasse visíveis
  para as duas partes conforme o design.
- Agenda do fornecedor: mês com dias livre/pré-reservado/contratado/bloqueado, bloquear dia ou intervalo, capacidade
  por dia, "disponível hoje"; aviso de indisponibilidade antes de pedir proposta.
- Cancelamento mostrando o reembolso sobre o pago e o crédito de R$ 100 quando o fornecedor cancela.
- Valores sempre como string decimal formatada em BRL (sem float).

## Verificação
`front/`: build e lint. Stack local com `seed:demo`: aceitar proposta → pagar sinal → recibo → pagar saldo; deixar uma
pré-reserva expirar (ajuste a data no banco); bloquear dia na agenda e ver o aviso ao pedir proposta. Confirme no
relatório que nenhum campo de cartão é enviado (aba Rede).
