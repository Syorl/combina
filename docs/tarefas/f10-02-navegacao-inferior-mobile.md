# Tarefa f10-02 — Barra de navegação inferior no celular (Bottom Navigation)

Executor: (definido no despacho)

Branch: `tarefa/f10-02-navegacao-inferior-mobile` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f10-02-navegacao-inferior-mobile-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U2, U10) e auditoria `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`.

## Contexto e Problema

Na auditoria de usabilidade (f9-06), observou-se que na visualização móvel (375 px) todas as abas principais e links de navegação ficam concentrados no topo da página. O usuário precisa esticar o polegar até o topo da tela do smartphone ou usar as duas mãos para alternar entre início, pedidos, conversas e perfil, diminuindo a ergonomia e a eficiência (H7).

## O que fazer

1. **Criar componente `BarraNavegacaoInferior` para mobile (< 768 px):**
   - Posicionamento fixo na base (`fixed bottom-0 inset-x-0 z-40`).
   - Suporte a `padding-bottom: env(safe-area-inset-bottom)` para aparelhos com barra de gestos (iOS/Android).
   - Altura de 56 px a 64 px, com ícone e rótulo claro abaixo do ícone (tamanho de fonte legível ~11-12 px).
   - Alvo de toque de cada aba ocupando largura proporcional e altura total da barra (≥ 48 px).
2. **Itens por perfil:**
   - **Organizador:** Início · Agora · Eventos · Conversas · Perfil.
   - **Fornecedor:** Início · Pedidos (com badge do Agora) · Serviços · Conversas · Perfil.
   - **Admin:** Painel · Fila/Agora · Usuários · Finanças · Mais.
3. **Badges de notificação:**
   - Contador vermelho/destaque de mensagens e propostas não lidas na aba correspondente.
4. **Espaçamento de conteúdo:**
   - Adicionar `pb-16` / `pb-20` no container principal de páginas móveis para evitar que a barra sobreponha rodapés ou formulários.

## Pronto quando

- Barra visível apenas em telas móveis (< 768 px) e oculta no desktop (≥ 768 px).
- Navegação suave entre abas mantendo o estado de scroll.
- `npm run build` e `npm test` passando em `front/`.
