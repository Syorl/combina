# Relatório f6-26
Branch: tarefa/f6-26-front-moderno-motion
Status: parcial (núcleo entregue; itens de lista/compartilhado ficaram de fora, ver Desvios)

## Feito
- Biblioteca: `motion@14.5.0` (versão exata) só em componentes cliente, via `LazyMotion` + `MotionConfig reducedMotion="user"` no layout raiz (`components/ui/movimento.tsx`). Os recursos (`domMax`: arrastar e layout) são baixados depois da primeira pintura (`recursos-motion.ts`). GSAP não adicionado.
- Folha/diálogo: arrastar para fechar com física (`m.dialog`, `drag="y"`, elástico, fecha por distância ou velocidade, volta com mola se for curto) → `components/ui/folha.tsx`.
- Abas: indicador deslizante (`layoutId`) na barra superior e na barra de abas do celular → `components/layout/navegacao.tsx`.
- Aba "Conversas" (ícone de mensagem) na navegação de organizador e fornecedor, apontando para `/conversas`; tela provisória lista as solicitações com chat pelas rotas existentes (`/solicitacoes/enviadas|recebidas`) → `app/conversas/`. A f6-27 substitui.
- Microinterações: coração com mola ao favoritar (`coracao.tsx`); contador "Faltam N dias" sobe em 300 ms (`contador.tsx`); botão de formulário mostra check após o sucesso (`campos.tsx`, `form-acao.tsx`); puxar para atualizar no celular, com indicador que acompanha o dedo (`puxar-atualizar.tsx`).
- Intuitivo: "Próximo passo" no Início do organizador, calculado do estado (pagar sinal, responder propostas, criar evento, pedir orçamentos, ver a jornada) → `proximo-passo.tsx`, `app/painel/page.tsx`. Dicas de primeira vez dispensáveis, guardadas no aparelho, na busca, no mapa e no chat → `dica.tsx`.

## Verificação
- build: ok; lint: 0 avisos.
- JS da primeira carga (`/auth/login`, gz): main 181,6 kB → 193,1 kB (+11,5 kB; limite ~40 kB). O chunk de recursos do Motion é carregado depois.
- Navegador (375 e 1280 px, claro e escuro, com e sem `prefers-reduced-motion`): Início do organizador e do fornecedor, `/conversas`, indicador de aba mudando de lugar, menu da conta arrastado até fechar e arraste curto voltando, dica da busca (aparece e não volta), coração; sem erros de página.

## Desvios do pedido
- Entrada "com mola" de popups: mantida a animação CSS dos tokens (sem sobressalto, para não abrir fresta na folha); a mola vale no arraste e na volta.
- Cascata, `layout`/`AnimatePresence` em favoritos, checklist, notificações e propostas: não feitos (listas são renderizadas no servidor; a cascata CSS curta da f6-22 segue valendo).
- Elemento compartilhado (cartão → loja, evento → jornada): continua nas View Transitions já existentes; `layoutId` não atravessa rotas do App Router (uma abordagem por rota).
- Troca de página: mantidas as View Transitions.
- Com 6 itens a barra de abas do celular fica apertada (fonte 9,5 px).

## Dúvidas
- Ficam 6 abas no celular; vale decidir se "Contratações" ou "Favoritos" vai para o menu da conta.
