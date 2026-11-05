# Tarefa f7-14 — Correções depois da junção da f7-04, f7-08 e f7-11

Executor: Antigravity

Branch: `tarefa/f7-14-correcoes-integracao` (a partir da `main` **local** atual, que já tem as três juntas e ainda não
foi enviada)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-14-correcoes-integracao-relatorio.md`.

Cada tarefa passava sozinha; juntas, 3 suítes de integração falham (20 testes):
1. `confianca-contratos-moderacao.spec.ts` e `publico-vitrine.spec.ts`: cadastram usuários sem `aceiteTermosVersao`,
   que a f7-11 tornou obrigatório → `Cannot read properties of undefined (reading 'id')`. Use o helper de cadastro
   comum dos testes (ou crie um) enviando `aceiteTermosVersao: VERSAO_TERMOS_ATUAL`, para nenhum teste repetir isso.
2. `financeiro-metricas-verificacao-lgpd.spec.ts` (selo verificado): a regra antiga exigia 3 fotos descritas; a f7-04
   passou a exigir CNPJ válido. Unifique numa regra só e coerente: **CNPJ válido + 3 fotos descritas** para pedir a
   verificação; o admin confirma. Ajuste serviço e os dois testes, e atualize `docs/especificacao.md`.
3. Confira que `seed:demo` continua rodando (cadastros com aceite, fornecedores de exemplo verificados de forma
   coerente).

Banco de teste: `.../eventos_test`. `npm run build`, `npm test` e `npm run test:integration` **completos** passam.
