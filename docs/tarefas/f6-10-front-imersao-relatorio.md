# Relatório f6-10-front-imersao
Branch: tarefa/f6-10-front-imersao
Status: parcial (núcleo entregue; itens listados em "Desvios" ficaram de fora)

## Feito (só `front/`, sem dependência nova)
- **Movimento:** View Transitions do React 19.3 (`<ViewTransition>` no layout: fade 150 ms + deslize 220 ms; morph compartilhado `loja-<id>` cartão da busca → capa da loja e `evento-<id>` cartão/Início → dashboard do evento). Entrada escalonada (`.anim-entrar`, 35 ms por item) em cartões, eventos, categorias, carrosséis e linha do tempo. Botões comprimem ao toque (`scale .98`), contador de notificações salta ao mudar (`key`), toasts sobem de baixo, esqueleto com brilho (`.esqueleto`) no lugar do pulso. Só `transform`/`opacity`; `prefers-reduced-motion` zera animações, transições de página, confete e compressão (verificado: `animation-name: none`).
- **Folha (`ui/folha.tsx`):** `<dialog>` nativo: celular = sobe de baixo com mola curta e arrasta pela alça para fechar; computador = diálogo centrado; fundo escurece, foco preso, Esc e clique fora fecham. Usada em toda confirmação (`AcaoConfirmada`: cancelar, recusar, aceitar...), que fecha sozinha ao concluir sem erro.
- **Fotografia/profundidade:** capa da loja em tela cheia com degradê só na base e nome/nota sobrepostos (`marketplace/capa-loja.tsx`); galeria em carrossel `scroll-snap` no celular (grade no computador); cartões da busca 4:3 com nota e "a X km" sobre a foto e carrossel de até 3 fotos (`marketplace/cartao-fornecedor.tsx`); 9 ilustrações de traço por categoria (`ui/ilustracoes.tsx`) em atalhos do Início, "perto de você" e lojas/cartões sem foto; sombras tingidas de terracota (`shadow-marca`, `shadow-folha`) em hover/foco, folhas e cartão do evento.
- **Jornada:** dashboard do evento (`eventos/jornada.tsx`): anel de progresso (média de tarefas, fornecedores contratados e pagamentos; parte sem itens não entra na média e diz "ainda sem itens"), "Faltam N dias" grande, próximos passos clicáveis e linha do tempo com marcos reais (sinal a pagar, saldo, tarefas com prazo, dia do evento). Início do organizador: próximo evento em destaque escuro, atalhos de categoria, "perto de você" (cidade escolhida) em carrossel.
- **Recompensa:** `Celebracao` (check que se desenha + confete curto + `vibrate(10)` quando há toque prévio e sem reduced-motion) ao pagar o sinal (contratação confirmada) e ao avaliar, mostrada na janela de 2 min após o fato.
- **Busca com mapa:** alternância Lista/Mapa; no modo mapa, mapa alto (quase tela cheia no celular) com cartões deslizáveis embaixo; escolher cartão centraliza e destaca o marcador da cidade, tocar no marcador leva ao cartão (`localizacao/mapa-cartoes.tsx`, `mapa.tsx`). Filtros ficam recolhidos nesse modo.

## Verificação
- `front/`: lint (0 avisos) e build ok. Imagens em `<img>` com `width/height` e `loading` (sem `next/image`: a API já entrega webp otimizado e o standalone não tem `sharp` no front; dimensões reservadas, CLS 0).
- Stack local com `seed:demo` + 3 fotos de portfólio em dois fornecedores (Edge headless 390×844 e 1440×900, capturas em `$TEMP`, fora do repo): busca com 3 fotos nos cartões; loja com capa da foto; jornada "Faltam 143 dias" com próximos passos e linha do tempo; folha abre com `dialog.open`, título e fecha com Esc; modo mapa com 10 cartões e seleção (`aria-pressed`); sem erro de console. LCP local (cache desligado) da busca e da loja: ~70–110 ms; CLS 0. (A 1ª medição fria da busca deu 3,5 s por causa do build recém-subido; repetida, ficou como acima.)
- Descrição do que cada transição faz: página = fade/deslize curto; cartão→loja = a mídia do cartão cresce até virar a capa; cartão do evento→dashboard = o cartão escuro se expande; folha = sobe com leve ultrapassagem; anel = preenche em 0,9 s.

## Desvios do pedido
- **Não feitos:** folhas para filtros e "pedir proposta" (só confirmações e ações usam a Folha; pagar segue inline), indicador deslizante nas abas, pulso do coração (não há favoritos ainda: a classe `.anim-pulso` está pronta para a f6-08), tela cheia real do mapa no celular (usa ~100dvh − 14rem), vídeos/capturas versionadas (as capturas ficaram fora do repo, como pedido).
- A lista da API (`GET /fornecedores`) não traz fotos: a página da busca consulta o perfil de cada fornecedor da página (≤10 chamadas em paralelo). Melhor a API incluir as 3 primeiras fotos na lista.
- Sem biblioteca de animação: tudo em CSS + View Transitions (peso extra ≈ 0 KB de JS além dos componentes).

## Dúvidas
- Incluir `fotos` (≤3) em `GET /fornecedores` na API para eliminar o N+1 da busca.
- Os cartões "perto de você" do Início usam ilustração (sem foto) para não multiplicar chamadas.
