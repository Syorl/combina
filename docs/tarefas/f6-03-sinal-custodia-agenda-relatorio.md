# Relatório f6-03
Branch: tarefa/f6-03-sinal-custodia-agenda
Status: concluído

## Feito
- Schema e migrations com enums, BloqueioAgenda, CreditoOrganizador e campos de sinal, custódia e recibo → `api/prisma/schema.prisma`, `api/prisma/migrations/20261031010000_sinal_custodia_agenda/migration.sql`
- Utilitários de sinal (arredondamento meio para cima) e dias úteis bancários → `api/src/modules/propostas/utils/sinal.util.ts`, `api/src/modules/contratacoes/utils/dias-uteis.util.ts`
- Propostas com `percentualSinal` (30-50, padrão 40) e aceite gerando `PRE_RESERVADA` (+48h) com verificação de agenda → `api/src/modules/propostas/service/propostas.service.ts`
- Pagamento de sinal `POST /contratacoes/:id/pagar-sinal` simulado (Pix/Cartão), ativação, recibo CMB sequencial, encerramento de concorrentes e revelação de endereço → `api/src/modules/contratacoes/service/contratacoes.service.ts`, `contratacoes.controller.ts`
- Pagamento de saldo `POST /contratacoes/:id/pagar-saldo` até o evento, recibo sequencial e pagamentos em custódia → `api/src/modules/contratacoes/service/contratacoes.service.ts`
- Crons com `@nestjs/schedule`: expiração de pré-reservas (10 min), aviso de saldo (35 dias) e repasse de custódia 2 dias úteis pós-evento com stub `temOcorrenciaAberta` → `api/src/modules/contratacoes/service/contratacoes-cron.service.ts`, `api/src/app.module.ts`
- Cancelamento ajustado para calcular reembolso sobre valor pago (sinal + saldo) e gerar R$ 100 em `CreditoOrganizador` (12 meses) quando cancelado pelo fornecedor com abatimento automático em novos sinais → `api/src/modules/cancelamentos/service/cancelamentos.service.ts`
- Agenda do fornecedor: bloqueios, capacidade por dia, disponibilidade pública e agenda do mês → `api/src/modules/fornecedores/service/agenda-fornecedor.service.ts`, `agenda-fornecedor.controller.ts`

## Verificação
- build: ok (`npm run build`)
- testes: 197 unitários passando (25 suites), 170 integração passando (13 suites)
- extras: `npm run test:integration -- tests/integration/sinal-custodia-agenda.spec.ts` → 7 testes passando cobrindo fluxo completo, crons, concorrência, créditos e bloqueios

## Desvios do pedido
- Adicionada dependência `@nestjs/schedule` para gerenciar os agendamentos dos crons no ecossistema NestJS conforme especificado nas regras.

## Dúvidas
- nenhuma
