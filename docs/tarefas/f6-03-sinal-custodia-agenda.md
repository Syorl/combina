# Tarefa f6-03 — Sinal, pré-reserva, saldo, custódia/repasse, crédito e agenda do fornecedor

Executor: Antigravity

Branch: `tarefa/f6-03-sinal-custodia-agenda` (a partir da `main` com a f6-02)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-03-sinal-custodia-agenda-relatorio.md`.
Fonte das regras: `docs/design/combina/funcionalidades-novas.md` — seções de pagamento de sinal, contratação
confirmada, fornecedor cancelou (crédito), financeiro (repasse) e agenda do fornecedor — **e a seção final
"Respostas do usuário"**, que prevalece. Telas: `Pagamento`, `WebPagamento`, `Contratado`, `Agenda`, `WebAgenda`,
`Cancelamento`, `WebFornecedorCancelou`.

## Regras (resumo; detalhes no documento)
- Proposta ganha `percentualSinal` (30–50, padrão 40). Valores calculados no servidor com `Prisma.Decimal`.
- Aceite deixa de pagar o total: cria a contratação `PRE_RESERVADA` com `preReservaExpiraEm = +48 h`.
  `POST /contratacoes/:id/pagar-sinal` `{forma: PIX|CARTAO}` (simulado; nunca receber nem guardar número de cartão
  — o front só manda a forma) → `ATIVA`, pagamento SINAL, recibo `CMB-000001` sequencial.
  Cron (`@nestjs/schedule`, a cada 10 min, idempotente) expira pré-reservas vencidas e libera a data.
- Saldo: `POST /contratacoes/:id/pagar-saldo` até 30 dias antes do evento; notificação 35 dias antes (cron diário,
  sem duplicar).
- Custódia: todo pagamento fica `EM_CUSTODIA`; repasse ao fornecedor 2 dias úteis após o evento (cron) se não houver
  ocorrência aberta (deixe o gancho `temOcorrenciaAberta(contratacaoId)` retornando false; a f6-05 implementa).
- Cancelamento: reembolsos sobre o que foi pago (organizador: decisão 5; fornecedor: 100% + **crédito de R$ 100**
  em `CreditoOrganizador` válido 12 meses, usável para abater sinal; nunca deixa o saldo negativo nem vale mais que o
  sinal). Ajustar o módulo de cancelamentos existente.
- Agenda do fornecedor: `BloqueioAgenda` (dia ou intervalo, motivo), `capacidadePorDia` (padrão 1) e
  `disponivelHoje` no perfil; a data fica ocupada na pré-reserva e na contratação ativa; `GET /fornecedores/agenda?mes=`
  (dono) e disponibilidade pública por data (só livre/ocupado) usada para avisar antes de pedir proposta.
- Concorrência: pagar sinal duas vezes, pagar após expirar, dois aceites para a mesma data com capacidade 1 → só um
  vence (transação + `updateMany` com status esperado).

## Testes
Unitários dos cálculos (40% de 7.200,00 = 2.880,00; 30% de 100,01 = 30,00 com arredondamento definido e
documentado). Integração: fluxo completo aceite → sinal → saldo → repasse (simule datas no banco), expiração da
pré-reserva, crédito aplicado, conflito de agenda, terceiros → 404. Banco: `.../eventos_test`.

## Pronto quando
`npm run build`, `npm test`, `npm run test:integration` passam; relatório lista endpoints, estados e crons.
