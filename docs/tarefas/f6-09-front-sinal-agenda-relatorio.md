# Relatório f6-09-front-sinal-agenda
Branch: tarefa/f6-09-front-sinal-agenda
Status: concluído

## Feito (só `front/`)
- **Proposta com sinal:** campo "Sinal (% do valor)" de 30 a 50 (padrão 40) com prévia ao vivo de sinal e saldo (BigInt, sem float) → `features/fornecedores/formularios.tsx`, `lib/formatar.ts` (`calcularSinal`), action `enviarProposta`. Detalhe da proposta mostra sinal, saldo e total para fornecedor e organizador; a confirmação do aceite explica as 48 h e o sinal.
- **Pré-reserva e pagamento:** aceitar leva à contratação `PRE_RESERVADA` com contagem regressiva (`contratacoes/contagem.tsx`, recarrega ao chegar a zero) e formulário "Pagar sinal" (Pix ou cartão simulados, crédito do organizador pré-marcado) → `contratacoes/form-pagamento.tsx`, actions `pagarSinal`/`pagarSaldo`. Ativa: recibos CMB, "Pagar saldo" com vencimento, nota de custódia/repasse (2 dias úteis após o evento) e valor em custódia para as duas partes. Expirada: aviso próprio, sem formulário.
- **Contratação:** 4 estados (pré-reservada, ativa, cancelada, expirada), pagamentos com tipo, forma, recibo e status (custódia/repassado/reembolsado) → `contratacoes/telas.tsx`, `types/dominio.ts`.
- **Cancelamento:** texto de reembolso calculado sobre o **valor pago**; fornecedor cancelando informa 100% + crédito de R$ 100,00; a tela de cancelada mostra o reembolso efetivo e o crédito (visão do organizador).
- **Agenda do fornecedor** (`/fornecedor/agenda`, item novo no menu): calendário do mês (livre ○, pré-reservado ◐, contratado ●, bloqueado ✕: cor + símbolo + texto no `aria-label`), navegação de mês, eventos do mês, bloquear dia ou período, desbloquear, capacidade por dia (via PUT do perfil, como a API exige), "disponível hoje" → `features/agenda-fornecedor/*`, `app/fornecedor/agenda/page.tsx`.
- **Aviso antes de pedir proposta:** a página do fornecedor consulta a disponibilidade em cada evento ativo; ao escolher um indisponível aparece o aviso com o motivo (não bloqueia o envio) → `form-solicitacao.tsx`, `marketplace/[id]/page.tsx`.
- **Painéis:** organizador vê "Sinal a pagar" (com prazo) e crédito disponível; fornecedor vê card de agenda (disponível hoje, pré-reservas). **Orçamento** do evento ganhou "Contratações: sinal e saldo" (sinal já pago, ainda a pagar).

## Verificação
- `front/`: lint (0 avisos) e build ok.
- Stack local com `seed:demo` (Edge headless): aceitar proposta (R$ 4.500,50, 40% = 1.800,20 / 2.700,30) → pré-reserva com contagem 47h59 → pagar sinal por cartão → ativa, recibo CMB-000001, custódia → pagar saldo (Pix) → CMB-000002; texto de cancelamento com 100% sobre R$ 4.500,50; fornecedor cancela → "Reembolso R$ 4.500,50" e crédito de R$ 100 aparece no painel do organizador; novo aceite com crédito → sinal com "Crédito aplicado R$ 100,00" (CMB-000003).
- **Pré-reserva expirada:** `pre_reserva_expira_em` ajustado no banco → tela mostra "A pré-reserva expirou" e sem formulário de pagamento.
- **Agenda:** bloqueio de dia (29/12) aparece "Bloqueado, Folga de teste" no calendário; capacidade 1→2 salva; "disponível hoje" alterna; ao escolher no marketplace o evento dessa data aparece o aviso de indisponibilidade com o motivo.
- **Rede (cartão):** capturei os POSTs do navegador ao pagar com cartão digitando número e código: o corpo contém só `forma` (e `usarCredito=on` quando marcado) mais o id da ação; **nenhum campo de cartão é enviado** (os inputs do cartão não têm `name`).

## Desvios do pedido
- Nenhum de escopo. Sem testes automatizados de front (o projeto não tem runner); verificação foi manual/E2E acima.

## Dúvidas
- O pagamento do saldo não tem lembrete na UI além da data de vencimento e da notificação existente da API.
- Capacidade máxima de 50/dia é limite só do front (a API aceita qualquer inteiro ≥ 1).
- Sem tela de histórico dos créditos (só o saldo no painel e o uso no sinal); `GET /contratacoes/meus-creditos` já devolve a lista caso se queira.
