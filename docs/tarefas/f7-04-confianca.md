# Tarefa f7-04 — Contrato em PDF, fornecedor verificado e moderação

Executor: Antigravity

Branch: `tarefa/f7-04-confianca` (a partir da `main`; banco de teste `.../eventos_test_f703` se rodar depois da f7-03 na mesma worktree)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-04-confianca-relatorio.md`.

- **Contrato**: ao aceitar a proposta, gerar um contrato (PDF com `pdfkit` ou similar, versão fixada) com partes,
  evento, serviço, valores, sinal, política de cancelamento (decisões da especificação) e hash SHA-256 do conteúdo.
  Aceite eletrônico das duas partes (`POST /contratacoes/:id/contrato/aceitar`: data, IP truncado, user-agent curto);
  `GET /contratacoes/:id/contrato.pdf` só para as partes (404 para terceiros). Contrato imutável após o 1º aceite.
- **Verificado**: fornecedor envia CNPJ (validar dígitos) e o admin marca como verificado após conferir
  (`POST /admin/fornecedores/:id/verificar`, auditado). Selo "Responde rápido" calculado (mediana de resposta < 2 h
  nos últimos 30 dias). Ambos expostos no marketplace e na loja.
- **Moderação**: fila no admin para avaliações e mensagens denunciadas (as denúncias já existem): ocultar, manter,
  advertir; tudo auditado.

Testes: PDF gerado e baixável só pelas partes, hash estável, aceite único por parte, imutabilidade, CNPJ inválido
→ 400, verificar só admin, selos calculados, fila de moderação. build/test/test:integration passam.
