# Tarefa f6-10 — Camada de imersão no front do Combina

Executor: Sonnet

Branch: `tarefa/f6-10-front-imersao`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-10-front-imersao-relatorio.md`.
**Só `front/`.** Os tokens do Combina (`docs/design/combina/README.md`) continuam sendo a fonte de verdade: cor, fonte,
raios. O objetivo é a experiência parecer um **app de evento vivo**, não um formulário: movimento com propósito,
fotografia em primeiro plano, sensação de progresso e recompensa. Nada de enfeite gratuito (sem gradiente lavado,
sem emoji, sem dado inventado).

## 1. Movimento (perceptual)
- **Transições de página** com a View Transitions API (`next.config` `experimental.viewTransition` ou
  `document.startViewTransition` no cliente): fade + leve deslize (150–250 ms, `ease-out`).
  **Elemento compartilhado**: foto/nome do fornecedor no cartão da busca → cabeçalho da loja; cartão do evento →
  dashboard do evento.
- **Entrada escalonada** de listas e grades (cartões aparecem em cascata, 30–40 ms entre itens, só na 1ª pintura).
- **Micro-interações**: botão primário com leve compressão ao tocar (`scale-[.98]`), favoritar com "pulso" no coração,
  toasts que sobem de baixo no celular, contador de notificações que "salta" ao mudar, abas com indicador deslizante.
- **Folhas (bottom sheets)** no celular para filtros, pedir proposta, pagar e confirmar: sobem com mola curta, fundo
  escurece, arrastar para baixo fecha; no computador viram diálogos centrados.
- **Esqueletos com brilho** (shimmer sutil) no lugar de spinners; trocas de conteúdo com crossfade.
- Toda animação só com `transform`/`opacity`; **`prefers-reduced-motion` desliga tudo** (deixa só mudanças instantâneas).
  Prefira CSS + View Transitions; se precisar de biblioteca, só uma leve (ex.: `motion`) carregada sob demanda, e
  justifique o peso no relatório.

## 2. Fotografia e profundidade
- **Loja do fornecedor**: capa em tela cheia (primeira foto do portfólio) com escurecimento em degradê só na base para o
  texto, nome e nota sobrepostos; galeria em carrossel com `scroll-snap` no celular. Sem foto: ilustração da categoria.
- **Cartões da busca** com foto grande (proporção 4:3), nota e "a X km" sobre a imagem, carrossel de até 3 fotos.
- **Ilustrações próprias por categoria** (buffet, decoração, foto, música, espaço...): SVG de traço no estilo do logo,
  duas cores da paleta; usadas nos atalhos de categoria do Início, estados vazios e lojas sem foto.
- **Sombras com cor da marca** (`shadow` tingida de `#D9381E` a ~10%) em cartões em foco/hover, elevação maior em
  folhas e diálogos; superfícies em camadas (fundo `#F4F5F7`, cartões brancos, destaque escuro `#16181D`).
- Imagens com `next/image`, `placeholder` com cor média/blur, `sizes` corretos; carregamento progressivo.

## 3. Sensação de jornada (funcional)
- **Dashboard do evento** como jornada: anel de progresso (tarefas + fornecedores contratados + pagamentos),
  contagem regressiva grande ("faltam 143 dias"), linha do tempo do que falta até o dia, próximos passos clicáveis.
- **Momentos de recompensa** discretos: contratação confirmada e sinal pago com animação de check e confete curto
  (desligado em reduced-motion); avaliação enviada com agradecimento animado.
- **Início personalizado**: saudação com o nome, evento principal em destaque escuro, atalhos de categoria com
  ilustração, "perto de você" com a cidade escolhida em carrossel horizontal.
- **Busca com mapa**: alternar lista/mapa; no celular, mapa em tela cheia com cartões deslizáveis embaixo
  (selecionar cartão centraliza o marcador da cidade e vice-versa).
- **Feedback tátil** leve no celular (`navigator.vibrate(10)`) em ações confirmadas, se suportado e sem reduced-motion.

## 4. Qualidade
- Lighthouse/DevTools: sem queda relevante de desempenho (LCP da busca e da loja ≤ 2,5 s local com cache frio);
  nada de layout shift ao carregar imagens (dimensões reservadas).
- Acessibilidade mantida: foco visível, folhas com foco preso e Esc, `aria-live` nas trocas, contraste AA, alvos ≥ 44 px.
- Teste em celular (390×844) e computador (1440): grave 2–3 vídeos curtos ou sequências de capturas (fora do repo) e
  descreva no relatório o que cada transição faz.

## Verificação
`front/`: build e lint. Stack local com `seed:demo` (e algumas fotos de portfólio enviadas para ver as capas).
