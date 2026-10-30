# Relatório f6-14-front-data-ocorrencias
Branch: tarefa/f6-14-front-data-ocorrencias
Status: parcial (limite de uso atingido; sem verificação em navegador)

## Feito (só `front/`; tsc e lint ok, não testado na stack)
- Fotos: a busca passou a usar `fotos` da lista da API (N+1 removido).
- Tipos, rótulos e Server Actions: mudança de data (propor, confirmar, responder), ocorrências (abrir, responder, decidir) e pedido urgente de substitutos.
- Mudar a data: `/organizador/eventos/:id/mudar-data` (propor, respostas por fornecedor, confirmar com aceite de custo/cancelamento), atalho `/eventos/:id/mudanca-data` (link das notificações) e `/fornecedor/pedidos-mudanca-data/:id` (resposta; contexto lido da notificação, pois a API não tem GET do pedido).
- Substitutos: `/organizador/contratacoes/:id/substitutos` com seleção múltipla, preço comparado, distância e nota.
- Formulários de ocorrência (abrir, responder, decisão do admin com folha de confirmação) em `features/ocorrencias/formularios.tsx`.

## Falta
- Páginas `/ocorrencias/:id` (linha do tempo, valor congelado, responder) com layout, `/admin/ocorrencias` (fila + decidir) e item no menu do admin.
- Ligações: "Abrir ocorrência" e link de substitutos na contratação, "Mudar a data" no evento, pedidos de mudança de data no painel do fornecedor.
- Verificação na stack (`seed:demo`) e `npm run build`.

## Dúvidas
- API: `GET /ocorrencias/:id` dá 404 para admin (não passa `isAdmin`), a fila admin não traz histórico nem pagamentos, e não há listagem de pedidos de mudança de data nem de ocorrências por usuário.
