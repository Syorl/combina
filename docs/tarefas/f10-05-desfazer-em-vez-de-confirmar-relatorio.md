# Relatório f10-05-desfazer-em-vez-de-confirmar
Branch: tarefa/f10-05-desfazer-em-vez-de-confirmar
Status: concluído

## Feito
- `components/ui/desfazer.tsx`: `AcaoDesfazivel` (executa na hora, sem modal; aviso "…[ Desfazer ]" por 6 s; "Desfazer" chama a ação inversa; se a ação falhar o item volta e o erro aparece) e `ItemOtimista` (o item some com fade + recolhe a altura e volta no desfazer/erro; respeita movimento reduzido). Toast com ação passou de 9 s para 6 s (`toasts.tsx`).
- Serviço: Desativar sem diálogo, "Serviço pausado… Desfazer" → nova ação `reativarServico` (`features/fornecedores/actions.ts`).
- Pacote: Pausar / Mostrar na loja com Desfazer (inversa = `alternarPacote` do estado anterior).
- Tarefa: Iniciar / Concluir / Reabrir / Voltar para pendente com Desfazer (volta ao status anterior).
- Favoritos: remover (coração) sem confirmação, o cartão some na hora na lista de favoritos (`ItemOtimista`) e "Fornecedor removido dos favoritos. Desfazer".
- Conversa arquivada/silenciada já tinha toast com Desfazer (nada a mudar).
- Continuam com confirmação (irreversíveis): excluir tarefa, excluir pacote, remover foto do portfólio, cancelamentos, exclusão de evento/conta.

## Verificação
- `npm run build` ok (precisei de `npm ci` na worktree: o `qrcode` da main não estava instalado), `tsc` e `eslint` limpos. O front não tem script `npm test`.
- E2E na stack própria da worktree (`e2e/testes/desfazer.spec.ts`): desativar serviço sem diálogo + Desfazer reativa, e remover favorito com cartão sumindo + Desfazer devolvendo (persistido), em 1280 e 375 px: 4/4.

## Desvios do pedido
- A ação roda na hora e o "Desfazer" chama a ação inversa (em vez de adiar a chamada até o fim do tempo): se a pessoa fecha a aba, a ação já foi gravada.

## Dúvidas
- Observei fora do escopo: na lista de favoritos o detalhe do cartão mostra "[object Object]" no lugar do bairro.
