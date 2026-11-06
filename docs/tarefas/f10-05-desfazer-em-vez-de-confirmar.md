# Tarefa f10-05 — Padrão Desfazer em vez de confirmações bloqueantes

Executor: (definido no despacho)

Branch: `tarefa/f10-05-desfazer-em-vez-de-confirmar` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f10-05-desfazer-em-vez-de-confirmar-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U7) e auditoria `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`.

## Contexto e Problema

Na auditoria de usabilidade (f9-06), observou-se excesso de caixas de diálogo modais de confirmação ("Tem certeza que deseja...") para ações que são facilmente reversíveis (H3 - Controle do usuário e H7 - Eficiência):
- Ao arquivar uma conversa no chat, abre-se um modal de confirmação.
- Ao remover um fornecedor dos favoritos ou desmarcar uma tarefa, exige-se duplo clique de confirmação.
- Ao pausar um serviço no catálogo do fornecedor, surge uma confirmação bloqueante.
Esse excesso de diálogos desacelera o usuário em tarefas diárias rotineiras.

## O que fazer

1. **Implementar padrão de Toast com ação de "Desfazer" (`ToastDesfazer`):**
   - Ao executar uma ação reversível:
     - Aplicar atualização otimista imediata na interface (remove o item da lista visualmente com animação suave de fade/slide).
     - Exibir Toast de feedback no canto inferior (ou topo no mobile) com duração de 5 a 6 segundos:
       - *"Conversa arquivada. [ Desfazer ]"*
       - *"Fornecedor removido dos favoritos. [ Desfazer ]"*
       - *"Serviço pausado. [ Desfazer ]"*
   - Se o usuário clicar em "Desfazer" antes do tempo expirar: reverter o estado na UI e cancelar/reverter a chamada de mutação na API.
2. **Manter confirmação modal estritamente para ações destrutivas irreversíveis:**
   - Excluir evento definitivamente.
   - Cancelamento de contratação confirmada com penalidade/multa.
   - Exclusão permanente de conta de usuário.

## Pronto quando

- Ações reversíveis (arquivar, favoritar, pausar itens) não exibem modal bloqueante e fornecem toast com botão "Desfazer".
- `npm run build` e `npm test` passando em `front/`.
