# Tarefa f7-18 — Caixas de seleção (select) no visual do Combina

Executor: Argon

Branch: `tarefa/f7-18-front-selects` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-18-front-selects-relatorio.md`. **Só `front/`.**

Problema apontado pelo usuário (com print do campo "Perfil" no cadastro): **todas** as caixas de seleção usam o
`<select>` nativo, e a lista que abre (fundo branco, item azul do sistema, cantos retos) não acompanha o design.

- Crie um componente `Selecao` (em `components/ui/`) no padrão do Combina: botão em pílula com a seta, lista suspensa
  com material de vidro, cantos arredondados, item ativo com a cor primária/realce do Combina, ícone opcional por
  opção, claro e escuro, animação de entrada curta (Motion, reduced-motion respeitado). No celular, a lista abre como
  folha inferior (componente `Folha` existente).
- Acessibilidade completa no padrão ARIA *listbox/combobox* (`aria-expanded`, `aria-activedescendant`), teclado
  (setas, Home/End, Enter, Esc, digitar a inicial), foco visível, rótulo associado, funciona em formulário com Server
  Actions (input oculto com `name`) e com validação/erros atuais.
- Substitua **todos** os `<select>` do front (procure com `grep -rn "<select" front/src`), inclusive cadastro (Perfil),
  filtros da busca, formulários de evento, conta, admin. Para escolhas de 2–3 opções curtas (como o Perfil),
  prefira um **controle segmentado** (pílulas lado a lado) em vez de lista.
- Não quebre os testes e2e (seletores por papel/rótulo): ajuste-os se o papel mudar.

Verificação: build e lint; `npm run e2e` verde; navegador em 375 e 1280 px, claro e escuro, listando as telas trocadas.
