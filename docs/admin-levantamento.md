# Levantamento: o que o admin do Combina precisa fazer

Data: 05/11/2026. Base: telas em `front/src/app/admin` e rotas `admin/*` da API.

## O que já existe
| Área | Hoje |
|---|---|
| Início do admin | resumo e métricas (usuários novos, fornecedores, pedidos, contratações, valor em custódia, top categorias/cidades) |
| Fornecedores | fila de aprovação (aprovar, rejeitar, suspender), verificação (CNPJ + fotos) |
| Usuários | lista, bloquear/desbloquear |
| Denúncias e moderação | fila, decidir, ocultar/restaurar avaliações e mensagens, advertir |
| Ocorrências (disputas) | lista e decisão |
| Auditoria | registro imutável das ações sensíveis |

## O que falta (o que um admin de marketplace de eventos faz no dia a dia)
1. **"Precisa da sua atenção"** — uma caixa de entrada única, ordenada por urgência: fornecedores esperando aprovação
   há mais de 48 h, verificações, denúncias, ocorrências abertas, sinais/saldos vencidos, eventos nas próximas 48 h com
   pendência, repasses a liberar hoje.
2. **Financeiro** — dinheiro em custódia, repasses a liberar (2 dias úteis após o evento) e liberados, reembolsos e
   créditos emitidos, sinais e saldos vencidos, cancelamentos com multa, extrato por contratação. Tudo simulado.
3. **Contratações e eventos** — visão de todas as contratações por status, agenda de eventos da semana, sinais de
   risco (saldo vencido, fornecedor sem responder, mudança de data pendente, cancelamento recente).
4. **Ficha 360 do usuário e do fornecedor** — dados da conta, eventos/contratações, avaliações dadas e recebidas,
   denúncias, ocorrências, sessões ativas, histórico de auditoria; ações (bloquear, encerrar sessões, reenviar
   confirmação) num lugar só.
5. **Qualidade dos fornecedores** — nota, taxa e tempo de resposta, cancelamentos, ocorrências, inativos há 30+ dias;
   ranking e alertas (ex.: nota abaixo de 3,5).
6. **Configurações da plataforma** — % do sinal, prazos (pré-reserva, saldo, repasse, janela de ocorrência), crédito
   da indicação, limites do "modo apresentação"; editáveis pela tela, com auditoria.
7. **Comunicados** — enviar aviso para todos, só fornecedores ou só organizadores (notificação no app + push), com
   agendamento e histórico.
8. **Catálogo** — categorias (ativar, ordem, ícone), cidades atendidas, destaques da página inicial (curadoria).
9. **LGPD** — pedidos de exportação e exclusão de conta, com prazo e status.
10. **Saúde do sistema** — API, banco, e-mail, push, geocodificação, última execução de cada rotina automática
    (lembretes, repasses, nova geocodificação), últimos erros.
11. **Relatórios** — exportar CSV de contratações, financeiro, usuários e fornecedores por período.

## Decisão do usuário
- Taxa/comissão da plataforma: **decidido em 05/11/2026 — sem taxa por enquanto** (trabalho de faculdade). Se mudar,
  o financeiro e o painel do admin precisam ser revistos.
