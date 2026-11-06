# Relatório f9-03-busca-global-atalhos
Branch: tarefa/f9-03-busca-global-atalhos
Status: concluído

## Feito
- API `GET /busca?q=` (JwtAuthGuard, throttle 60/min, `q` 2–60 com curingas LIKE removidos, máx. 5 por grupo): fornecedores, agora, eventos, pedidos, conversas → `api/src/modules/busca/`.
  - Organizador: fornecedores aprovados, itens do Agora, só os próprios eventos, pedidos e conversas.
  - Fornecedor: só os próprios pedidos e conversas (dono do perfil).
  - Admin: fornecedores de qualquer status.
  - Grupo `agora` atrás de checagem: se o modelo `itemAgora` não existir no Prisma, devolve vazio.
- Paleta Ctrl/⌘+K (e `/`, e lupa): tela cheia no celular, painel centrado no computador; setas/Enter/Esc, destaque do termo, recentes no `localStorage` (só caminhos internos), role combobox/listbox, animação com Motion (sem movimento se reduzido) → `front/src/features/busca/busca-global.tsx`.
- Ações rápidas: Pra agora, Novo evento, Abrir loja (fornecedor), Alternar tema; páginas por perfil → `comandos.ts`, `alternarTema()` em `seletor-tema.tsx`.
- Atalhos `g e`, `g a`, `g c` e `?` (lista), desligados ao digitar em campos ou com popup aberto → `atalhos.tsx`. Busca agora também para admin.

## Verificação
- build API e front: ok; lint front: ok
- testes unitários: 393 → 396 passando (3 novos, `busca.service.spec.ts`)
- integração (banco eventos_test_sonnet): 407 passando, 1 falhando — `data-ocorrencias-substitutos` (data 2027-02-03 vs 02-04, fuso horário; não toca na busca)
- novo `busca.spec.ts`: 7 passando (login, validação de q, IDOR entre organizadores, limite de 5, conversa só após mensagem, fornecedor)
- e2e (API e front locais + navegador): Ctrl+K → "sabor" → Enter abriu `/organizador/marketplace/<id>`; `g` `e` foi para `/organizador/eventos`

## Desvios do pedido
- Itens e ações do Agora (Pra agora, `g a`, páginas) ficam escondidos por `AGORA_PRONTO = false` em `comandos.ts`: as rotas do Agora ainda não estão na `main`. Trocar para `true` ao juntar as f8. O ícone "raio" só existe na f8-05; usei "estrela" (trocar depois).
- Link do item do Agora aponta para a loja do fornecedor; ajustar à rota da f8-04.

## Dúvidas
- Pedidos do fornecedor: busca por nome do evento/organizador; sem busca em contratações (o pedido falava só em eventos, pedidos e conversas).
