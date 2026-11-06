# Tarefa f10-06 — Onboarding rápido, salvamento em formulários e eliminação de jargões

Executor: (definido no despacho)

Branch: `tarefa/f10-06-onboarding-salvamento-jargoes` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f10-06-onboarding-salvamento-jargoes-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U4, U6, U8) e auditoria `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`.

## Contexto e Problema

Na auditoria de usabilidade (f9-06), três pontos de fricção cognitiva e incerteza foram identificados:
1. **Onboarding / Primeiro uso (H10):** Ao se cadastrar como organizador ou fornecedor, o usuário se depara com listas vazias sem nenhuma orientação ou incentivo visual para começar, aumentando a taxa de abandono inicial.
2. **Salvamento em formulários longos (H1, H5):** Assistentes de criação de evento em várias etapas não informam visualmente quando o rascunho está sendo salvo automaticamente, fazendo o usuário temer perder o progresso caso saia da tela.
3. **Jargões técnicos e inconsistência textual (H2, H4):** Na tela de auditoria do admin (`/admin/auditoria`), o termo técnico cru "UUID" é exibido nos cabeçalhos; no fluxo do cliente, termos como "Solicitação", "Pedido de Orçamento" e "Cotação" são misturados indiscriminadamente.

## O que fazer

1. **Onboarding em 3 telas por perfil (Ideia U4):**
   - Modal ou carrossel de boas-vindas com 3 ilustrações e dicas diretas após o primeiro login.
   - Botão de atalho: "Explorar com um evento de exemplo" que carrega dados de demonstração fictícios no estado local para navegação sem atrito.
2. **Indicador de salvamento de rascunho em tempo real (Ideia U6):**
   - Em formulários com mais de 2 etapas (`/organizador/eventos/novo`, `/fornecedor/catalogo/novo`):
     - Exibir tag discreta no topo: "Salvando..." durante digitação e "Rascunho salvo às HH:mm" após debounce de 1 segundo.
3. **Revisão de vocabulário e remoção de termos técnicos (Ideia U8):**
   - Na auditoria do admin (`/admin/auditoria`), substituir "UUID" por "Identificador" ou ocultar o hash sob um botão "Copiar código".
   - Padronizar toda a experiência do cliente usando "Pedido de Orçamento" em vez do termo frio "Solicitação".

## Pronto quando

- O primeiro acesso exibe o guia de 3 etapas com opção de explorar exemplo.
- Os assistentes de criação exibem o status de salvamento do rascunho.
- O termo "UUID" não é visível na tela e "Pedido de Orçamento" é padronizado.
- `npm run build` e `npm test` passando em `front/`.
