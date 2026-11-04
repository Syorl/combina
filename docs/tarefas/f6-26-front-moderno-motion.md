# Tarefa f6-26 — Front mais moderno e intuitivo com Motion

Executor: Sonnet

Branch: `tarefa/f6-26-front-moderno-motion`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-26-front-moderno-motion-relatorio.md`. **Só `front/`.**
Pedido do usuário: deixar o app mais moderno e intuitivo, com animações de biblioteca (citou "motion frames", GSAP).

## Biblioteca
Adote **Motion** (`motion`, antigo Framer Motion; `motion/react`, versão estável fixada) só em componentes cliente,
com `LazyMotion` + `domAnimation` para manter o pacote pequeno. **Não** adicione GSAP (redundante). Os tokens de
movimento da f6-22 continuam valendo; `useReducedMotion` em tudo. Nada de animação que atrase a ação do usuário.

## Onde aplicar
- **Popups e folhas**: entrada com mola (spring) e arrastar para fechar com física no celular (`drag="y"`).
- **Listas e cartões**: entrada em cascata curta, reordenar/remover com `layout` e `AnimatePresence` (favoritos,
  checklist, notificações, propostas).
- **Elemento compartilhado**: cartão do fornecedor → loja (`layoutId` na capa/logo), evento → jornada.
- **Abas e navegação**: indicador deslizante na barra superior e na barra de abas do celular; troca de página com
  fade/slide curto (sem quebrar as View Transitions já existentes — escolha uma abordagem por rota).
- **Microinterações**: favoritar (coração com pulso), botão com estado carregando → sucesso, contador do "Faltam N
  dias", selos de não lidas, pull-to-refresh visual no celular.
- **Intuitivo**: no Início, atalhos claros do próximo passo ("Peça orçamentos", "Responda 2 propostas", "Pague o
  sinal") calculados do estado do evento; dicas de primeira vez (coachmarks curtos, dispensáveis, guardados no
  aparelho) na busca, no mapa e no chat.
- **Aba "Conversas"**: reserve o lugar na navegação (barra superior e barra de abas do celular, com ícone) apontando
  para `/conversas`; a tela completa vem na f6-27, depois da API (f6-25). Por ora pode listar as solicitações com chat
  usando as rotas existentes.

Use as skills `vectorlab-ux-skills:motion`, `vectorlab-ux-skills:transitions`, `vectorlab-ux-skills:reduced-motion`
e `frontend-design:frontend-design`.

## Verificação
Front: build e lint; tamanho do JS da primeira carga antes/depois no relatório (não pode crescer mais que ~40 kB gz).
Navegador em 375 e 1280 px, claro e escuro, com e sem reduced-motion: registre as telas conferidas.
