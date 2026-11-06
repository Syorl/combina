# Tarefa f10-04 — Botão voltar, migalhas de pão e saídas de emergência consistentes

Executor: (definido no despacho)

Branch: `tarefa/f10-04-voltar-migalhas` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f10-04-voltar-migalhas-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U5) e auditoria `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`.

## Contexto e Problema

Na auditoria de usabilidade (f9-06), foram encontrados becos sem saída e inconsistências na navegação de retorno (H3 - Controle e liberdade do usuário):
- Em rotas secundárias móveis como `/organizador/eventos/[id]/mudar-data`, não há botão de "Voltar" visível no topo, deixando o usuário dependente do botão de voltar do navegador.
- Em telas de detalhes (`/organizador/contratacoes/[id]`, `/organizador/contratacoes/[id]/contrato`), o link de voltar é um texto fino (`← Voltar às contratações`) com apenas 24 px de altura, difícil de clicar em celulares.
- Modais e gavetas nem sempre fecham ao pressionar `Esc` ou ao clicar na área externa (backdrop).

## O que fazer

1. **Cabeçalho padronizado de página secundária (`CabecalhoSecundario`):**
   - No celular (< 768 px), todas as páginas de detalhe, formulários de edição e subtelas devem conter um cabeçalho fixo ou sticky com:
     - Botão `←` com alvo de toque ≥ 44x44 px.
     - Título da página truncado elegantemente.
     - Ação secundária ou de fechamento (se modal).
2. **Migalhas de navegação (Breadcrumbs) no desktop (≥ 768 px):**
   - Padronizar trilha legível no topo de telas filhas:
     - Exemplo: `Eventos > Casamento Marina & Gustavo > Orçamento`
   - Cada nó intermediário deve ser um link clicável e com foco visível.
3. **Saída de emergência e atalhos em modais e gavetas:**
   - Garantir que toda gaveta lateral e modal feche com a tecla `Esc`.
   - Adicionar botão de fechar (✕) com área de clique de 44x44 px no canto superior direito.
   - Tratar o evento `popstate` do navegador para fechar modais abertos sem deslogar ou sair bruscamente da tela.

## Pronto quando

- Todas as telas secundárias possuem botão voltar claro e acessível com 1 toque no celular.
- Todas as caixas de diálogo fecham com Esc e clique no backdrop.
- `npm run build` e `npm test` passando em `front/`.
