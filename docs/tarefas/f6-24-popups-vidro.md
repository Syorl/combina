# Tarefa f6-24 — Popups de verdade e efeito de vidro (estilo Apple)

Executor: Sonnet

Branch: `tarefa/f6-24-popups-vidro`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-24-popups-vidro-relatorio.md`. **Só `front/`.**

## Problema apontado pelo usuário
A tela "Onde será o seu evento?" (`/localizacao`) abre como **página solta**, com fundo preto vazio, logo do
Combina por cima e o link "Voltar sem escolher" — parece um popup, mas não é. O usuário quer popups de verdade, com o
conteúdo de trás **desfocado**, e efeito de vidro no estilo Apple (materiais translúcidos do iOS/macOS / "Liquid Glass")
como referência.

## 1. Popups de verdade
- `/localizacao` vira modal sobre a página atual com **rotas interceptadas** do App Router (`@modal` +
  `(.)localizacao`): abre por cima da tela de onde veio, fecha com X, Esc, toque fora ou voltar do navegador e
  devolve o foco. Acesso direto pela URL continua funcionando (página cheia, mas com o mesmo visual de vidro sobre
  um fundo com conteúdo, não preto vazio). Remover o logo solto e trocar "Voltar sem escolher" por fechar (X) +
  ação secundária no rodapé.
- Revisar **todas** as telas que hoje são "popup em página" e tudo que já é folha/diálogo (editar campo, avaliar,
  motivo, confirmar, busca global, menu da conta, filtros, toasts): mesmo componente, mesmo comportamento.
  No celular viram folha inferior com alça e arrastar para fechar; no computador, diálogo centralizado.
- Acessibilidade: `role="dialog"`, `aria-modal`, foco preso e devolvido, rolagem do fundo travada, `inert` no fundo.

## 2. Material de vidro
Crie tokens de material (ex.: `--vidro-fino`, `--vidro-regular`, `--vidro-espesso`) e aplique:
- **Fundo do popup (backdrop)**: escurecimento leve + `backdrop-filter: blur() saturate()` no conteúdo de trás.
- **Superfície do popup, menus, barra superior ao rolar, barra de abas do celular, toasts**: translucidez com
  `backdrop-filter: blur(...) saturate(...)`, borda interna clara de 1 px (reflexo), sombra suave em camadas,
  cantos arredondados grandes. Versões claro e escuro.
- Texto sempre com contraste AA sobre o vidro (camada de cor por baixo se preciso).
- Fallbacks: sem suporte a `backdrop-filter` → superfície opaca; `prefers-reduced-transparency: reduce` → opaco;
  `prefers-contrast: more` → borda mais forte; `prefers-reduced-motion` → sem animação de blur/escala.
- Desempenho: blur só em poucas camadas (não em listas/cartões repetidos), sem animar o valor do blur no celular
  fraco; use `opacity`/`transform` para entrar e sair.

Use as skills `vectorlab-ux-skills:surfaces`, `vectorlab-ux-skills:transitions`, `vectorlab-ux-skills:motion`,
`vectorlab-ux-skills:reduced-motion` e `frontend-design:frontend-design`. Cite no relatório o que cada uma mudou.

## 3. Carrosséis (acréscimo do usuário)
No computador não dá para ver o resto do carrossel "Perto de você" (e os outros carrosséis horizontais): o mouse
não rola para o lado. Em todos os carrosséis: setas anterior/próximo (botões redondos de vidro, aparecem no hover e
somem nas pontas), rolagem por roda/trackpad horizontal e arrastar com o mouse, `scroll-snap`, degradê nas bordas
indicando que há mais, teclado (setas quando focado) e `aria-label`. No celular continua o deslizar com o dedo.
Aproveite: "a 0,0 km" nos cartões vira "No seu bairro"/"Na sua cidade" quando a distância for menor que 1 km.

## Verificação
Front: build e lint. Navegador em 375 e 1280 px, claro e escuro: abrir `/localizacao` a partir do Início e da busca
e pela URL direta, e cada popup revisado; registre no relatório as telas conferidas.
