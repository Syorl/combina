# Tarefa f7-29 — Front: anexos no chat

Executor: Antigravity

Branch: `tarefa/f7-29-front-anexos-chat` (a partir da `main`; a API vem da f7-27, em paralelo)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-29-front-anexos-chat-relatorio.md`. **Só `front/`.**
Contrato da API em `docs/tarefas/f7-27-api-anexos-chat.md` (mensagem `multipart/form-data` com até 4 anexos; resposta e
socket com `anexos: [{ id, tipo, nome, tamanho, largura?, altura? }]`; download em
`/solicitacoes/:id/anexos/:anexoId` e `/miniatura`). Quando a branch `tarefa/f7-27-api-anexos-chat` tiver relatório,
faça `git merge tarefa/f7-27-api-anexos-chat` para testar de ponta a ponta e ajuste ao que ela realmente devolve.

- No chat (e na tela de conversas): botão de clipe e arrastar-soltar, até 4 arquivos, prévia antes de enviar
  (miniatura da foto, ícone + nome do PDF), remover antes de enviar, progresso de envio, erros claros (tipo, tamanho).
- Na conversa: fotos em grade de miniaturas que abrem em visualizador (galeria existente), PDF como cartão com nome e
  tamanho para baixar. Prévia da lista de conversas: "📷 Foto"/"📄 Arquivo".
- Upload e download **sempre pelo BFF** (o token nunca vai ao navegador); valide tipo/tamanho também no front.
- Visual do Combina (vidro, tokens, claro/escuro), acessível (rótulos, teclado), celular e computador. Não use
  `<input type="file">` cru: use o `CampoArquivo` da f7-21.

Verificação: build e lint; teste e2e: enviar uma foto e um PDF numa conversa e ver do outro lado.
