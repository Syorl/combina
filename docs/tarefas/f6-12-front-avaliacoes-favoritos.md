# Tarefa f6-12 — Front: avaliações em 5 critérios, favoritos, comparar propostas e folhas restantes

Executor: Sonnet

Branch: `tarefa/f6-12-front-avaliacoes-favoritos`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-12-front-avaliacoes-favoritos-relatorio.md`.
API pronta: relatório `f6-08-avaliacoes-favoritos-relatorio.md` (avaliação 5 critérios oculta/revelada, resposta do
fornecedor, indicadores e selo de excelência, favoritos, comparar propostas, `GET /localidades/:codigoIbge`).
**Só `front/`** (o Antigravity mexe na API). Mantenha a camada de imersão da f6-10.
Telas: `Avaliar`/`WebAvaliar`, `AvaliacoesRecebidas`/`WebAvaliacoesRecebidas`, `Favoritos`/`WebFavoritos`,
`Propostas`/`WebComparar`, `Fornecedor`/`WebFornecedor` (indicadores e selo), `Busca`/`WebBusca`.

## Escopo
- Avaliar com 5 critérios (estrelas acessíveis por teclado), comentário, aviso "fica oculta até..." e celebração.
  Avaliações recebidas do fornecedor com médias por critério, distribuição, % de recomendação, selo e responder.
  Loja pública com indicadores e selo de excelência.
- Favoritos: coração com pulso (`.anim-pulso`) nos cartões e na loja (otimista, desfaz se a API falhar), página de
  favoritos com filtro por evento.
- Comparar propostas (2–4) de um evento, como no design, com escolher/aceitar a partir da comparação.
- Usar `GET /localidades/:codigoIbge` e **remover o cookie `local_rotulo`** (o nome vem da API pelo código).
- Folhas que ficaram pendentes na f6-10: filtros da busca e "pedir proposta" no celular; indicador deslizante nas abas.

## Verificação
`front/`: build e lint. Stack local com `seed:demo`: avaliar pelos dois lados e ver a revelação; favoritar e
desfavoritar; comparar 3 propostas e aceitar uma.
