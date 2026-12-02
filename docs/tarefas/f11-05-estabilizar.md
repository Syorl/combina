# Tarefa f11-05: estabilizar os testes antes da entrega

Toda a f11 já está na `main`: reputação, deploy e redesign A/B/C/D. Falta deixar as suítes verdes.

Siga o `AGENTS.md` e responda em PT-BR. Cada parte tem seu próprio executor, sua branch (`tarefa/f11-05<letra>-...`, a partir da `origin/main`) e seu relatório (`docs/tarefas/f11-05<letra>-relatorio.md`). Faça `git merge origin/main` antes de terminar.

## f11-05a, testes de integração com data fixa (executor: Neon-1)
- `api/tests/integration/agenda-pacotes.spec.ts`, `orcamento-tarefas-agenda.spec.ts` e `data-ocorrencias-substitutos.spec.ts` usam datas fixas, como `2026-11-20`, que já ficaram no passado. Troque por datas relativas a hoje.
- `data-ocorrencias-substitutos.spec.ts:383` falha à noite em UTC-3: use datas no meio do dia ou monte-as em UTC.
- Verificação: rode a suíte de integração completa no seu banco (`eventos_test_neon1`). A meta é 0 falhas.

## f11-05b, admin Agora e seed (executor: Neon-2)
- A aba Qualidade de `/admin/agora?aba=qualidade` cai em "Algo deu errado". Descubra se o problema está na resposta de `GET /admin/agora/qualidade` ou no front (`features/admin/agora/*`) e corrija.
- O `moderacao-admin.spec` espera no seed a avaliação "Organizadora fantástica". Volte a colocar essa avaliação no seed sem quebrar o seed de notas da f11-01.
- Verificação: build da API, `npm test`, a integração do admin Agora e os e2e `admin-agora` e `moderacao-admin` na sua stack.

## f11-05c, e2e do front depois do redesign (executor: Claude, worktree OpusDesign)
- `admin-agora` no celular procura o botão `/Atenção|Agora/` da navegação antiga. Ajuste para a casca nova (fase A).
- `demo`: o painel "Roteiro da Apresentação" não aparece depois de entrar como organizador (`components/demo/painel-roteiro-demo.tsx`).
- `navegacao` (setas e teclado do carrossel), `agora.spec` (espera o fornecedor aceitar) e `agora-galera.spec` (abre o popup de login).
- Para cada falha, decida se o erro está no teste ou no app. Se estiver no app, corrija o app.
- Verificação: e2e completo na sua stack (`--workers=1`), com a lista do que passa e do que falha.
