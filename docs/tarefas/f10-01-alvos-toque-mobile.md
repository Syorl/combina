# Tarefa f10-01 — Alvos de toque no celular (mínimo 44 px) e seletores

Executor: (definido no despacho)

Branch: `tarefa/f10-01-alvos-toque-mobile` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f10-01-alvos-toque-mobile-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U10) e auditoria `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`.

## Contexto e Problema

Na auditoria de usabilidade (f9-06), identificou-se que controles essenciais de formulários em dispositivos móveis (375 px) possuem alvos interativos muito pequenos, violando as diretrizes de toque da WCAG 2.2 (alvo mínimo de 44x44 px) e a heurística de flexibilidade e eficiência (H7):
- `CampoData`: o botão do ícone de calendário possui dimensões de 32x32 px.
- `CampoHora`: o botão do seletor de horário possui dimensões de 32x32 px.
- `CampoNumero`: os botões de diminuir (−) e aumentar (+) possuem dimensões de 32x32 px.
- Badges e chips de filtro em páginas públicas medem 28 px de altura.
- O link do logotipo Combina no cabeçalho mobile mede 30 px de largura clicável.

## O que fazer

1. **Ajustar componentes de formulário (`front/src/components/ui/`):**
   - No `CampoData` e `CampoHora`, aumentar o alvo interativo do botão de acionamento para no mínimo 44x44 px (usando `min-w-[44px] min-h-[44px]` ou área clicável invisível com pseudo-elemento).
   - No `CampoNumero` (stepper), garantir que os botões de incremento e decremento tenham área de toque de no mínimo 44x44 px em telas menores que 640 px.
2. **Chips e tags interativas:**
   - Garantir que badges clicáveis (filtros, tags de status clicáveis) tenham altura mínima de 44 px em telas móveis ou espaçamento suficiente ao redor para evitar toques incorretos.
3. **Logotipo e links de cabeçalho:**
   - Adicionar padding horizontal suficiente no link do logo (`/` ou `/painel`) para que a área de toque atinja 44x44 px no celular.
4. **Links de rodapé e políticas:**
   - Adicionar espaçamento de toque vertical de no mínimo 44 px ou gap adequado nos links de `/termos`, `/privacidade` e `/auth/cadastro`.

## Pronto quando

- Nenhum botão ou controle de formulário com área menor que 44x44 px em 375 px nas telas auditadas.
- `npm run build` e `npm test` passando em `front/`.
