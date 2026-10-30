# Relatório f6-14-front-data-ocorrencias
Branch: tarefa/f6-14-front-data-ocorrencias
Status: concluído

## Feito (só `front/`, camada de imersão mantida)
- **Mudar a data:** `/organizador/eventos/:id/mudar-data` (botão "Mudar a data" no evento): propor nova data, ver a resposta de cada fornecedor (sem custo / com custo extra / indisponível, com observação), soma dos custos e confirmação com aceite explícito de custo extra e do cancelamento dos indisponíveis. Fornecedor responde em `/fornecedor/pedidos-mudanca-data/:id` (link da notificação) e vê os pedidos novos no painel. Atalho `/eventos/:id/mudanca-data` (link que a API põe na notificação).
- **Fornecedor cancelou:** a contratação cancelada mostra reembolso e crédito (f6-09) e o botão "Encontrar um substituto" → `/organizador/contratacoes/:id/substitutos`: lista com preço comparado ao contrato, distância e nota, seleção múltipla e "pedido urgente".
- **Ocorrências:** abrir (organizador ou fornecedor, até 7 dias após o evento) na contratação; `/ocorrencias/:id` (destino das notificações) com resumo, valor congelado, linha do tempo, resposta da parte contrária e decisão; `/admin/ocorrencias` com fila (Pendentes = abertas + em análise, Resolvidas) e decisão (liberar / reembolsar / acordo com %) em folha de confirmação que mostra o efeito financeiro antes de registrar.
- **Fotos:** a busca usa as `fotos` da lista (N+1 removido).

## Verificação
- `front/`: lint (0 avisos) e build ok.
- Stack local com `seed:demo` (Edge headless, 390×844): pedido de nova data a 2 fornecedores → confirmar com pendentes é recusado pela API → fornecedor 1 responde "com custo R$ 350,00" e fornecedor 2 "indisponível" (ambos pelo link do painel) → organizador vê as duas respostas e confirma (data do evento muda); contratação cancelada pelo fornecedor mostra "Encontrar um substituto" → 3 opções → pedido urgente enviado; ocorrência de atraso aberta pelo organizador (valor congelado visível) → fornecedor responde → admin vê na fila, escolhe acordo 40% (efeito exibido) e decide: API registra `ACORDO_PARCIAL`, reembolso R$ 960,00 e liberado R$ 1.440,00. Sem exceção de console.

## Desvios / limites
- A API não tem GET do pedido de mudança de data nem listagem para o fornecedor: o contexto e a lista do painel vêm das notificações (`MUDANCA_DATA_SOLICITADA` não lidas); depois de responder, o pedido continua aparecendo até a notificação ser lida.
- Depois da decisão da ocorrência os pagamentos da contratação continuam "Em custódia" na tela das duas partes: a API só atualiza o status no repasse/reembolso efetivo (não verifiquei o cron). O resultado aparece em `/ocorrencias/:id` (valores reembolsado e liberado).
- Admin: `GET /ocorrencias/:id` dá 404 para o admin e a fila não traz histórico nem pagamentos; a fila mostra o valor do contrato, não o valor congelado.
- Depois de confirmar a mudança de data a tela volta ao estado "Propor nova data" (a mensagem de sucesso some junto com o formulário).

## Dúvidas
- Incluir na API `GET /fornecedores/pedidos-mudanca-data` (lista/detalhe), `isAdmin` em `GET /ocorrencias/:id` e o status dos pagamentos congelados/decididos.
