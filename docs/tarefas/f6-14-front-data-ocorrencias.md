# Tarefa f6-14 — Front: mudar a data, ocorrências e substitutos

Executor: Sonnet

Branch: `tarefa/f6-14-front-data-ocorrencias`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-14-front-data-ocorrencias-relatorio.md`.
API pronta: relatório `f6-11-data-ocorrencias-substitutos-relatorio.md`. **Só `front/`** (o Antigravity mexe na API).
Mantenha a camada de imersão. Telas: `AlterarData`/`WebAlterarData`, `Cancelamento`/`WebFornecedorCancelou`,
`CancelarServico`/`WebCancelarServico`, `Ocorrencia`, `AcompanharOcorrencia`, `WebOcorrencias`, `WebAdminFila`,
`Dashboard`/`WebDashboard` (pendências).

## Escopo
- Mudar a data: organizador propõe, acompanha as respostas dos fornecedores (sem custo / com custo extra /
  indisponível), aceita custos e confirma; fornecedor responde a partir da notificação e do painel.
- Fornecedor cancelou: aviso com reembolso e crédito, lista de substitutos (preço comparado, distância, nota) com
  seleção múltipla e "pedido urgente".
- Ocorrências: abrir (organizador ou fornecedor, até 7 dias após o evento), acompanhar a linha do tempo, responder,
  ver o valor congelado; admin decide (liberar / reembolsar / acordo com %) a partir da fila, com confirmação.
- Atualize os pontos que usavam N+1 para as fotos: `GET /fornecedores` já traz até 3 fotos.

## Verificação
`front/`: build e lint. Stack local com `seed:demo`: mudança de data com dois fornecedores, ocorrência aberta → decisão
do admin → repasse/reembolso refletido no financeiro das duas partes; substitutos após cancelamento do fornecedor.
