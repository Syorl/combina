# Tarefa f7-16 — Admin: fila de moderação e verificação de fornecedores

Executor: Argon

Branch: `tarefa/f7-16-front-admin-moderacao` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-16-front-admin-moderacao-relatorio.md`. **Só `front/`.**
Leia o relatório f7-04. Não mexa em `app/auth`/`@modal/(.)auth` (Sonnet) nem nas telas de contrato, selos do lado do
fornecedor, vitrine e página inicial (OpusDesign).

1. **Fila de moderação** em `/admin`: avaliações e mensagens denunciadas, com o conteúdo, motivo, quem denunciou
   (como a API devolver), e as ações Ocultar / Manter / Advertir (popup com motivo; confirmação), filtros por tipo e
   status, contadores, estados vazios. Atualiza a lista sem recarregar a página.
2. **Verificação de fornecedores** em `/admin`: lista de pedidos de verificação (CNPJ, fotos, dados da loja), ação
   "Verificar" (popup de confirmação), histórico.
3. Mesmo visual do app (vidro, tokens, modo escuro), acessível por teclado, 375 e 1280 px.

Verificação: build e lint do front; acrescente um teste e2e (admin oculta uma avaliação denunciada) em `e2e/testes/`.
