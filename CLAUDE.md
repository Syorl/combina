# Notas para o Claude

O fluxo de trabalho deste repo está em `AGENTS.md`: o Claude escreve pedidos em `docs/tarefas/<id>.md`,
o Antigravity implementa numa branch e escreve `docs/tarefas/<id>-relatorio.md`.

## Papel
Na pasta principal (`main`) eu sou o **coordenador** (ver `docs/orquestracao.md`): quebro o trabalho em
`docs/tarefas/<id>.md`, despacho com `scripts/orca/delegar.sh <worker> <id>`, reviso e faço merge.
Implementação vai para os workers: Antigravity (regras de negócio) e Sonnet (segurança, front, Docker).
Só implemento direto o que for trivial. Em uma worktree `Sonnet`, sou o worker e sigo o `AGENTS.md`.

## Minhas áreas
Segurança, front-end e Docker (ver divisão em `AGENTS.md`). Nas revisões, toda mudança de domínio passa também por um
olhar de segurança (IDOR, mass assignment, autorização por perfil).

## Revisão econômica (para não gastar tokens à toa)
Ao revisar uma tarefa, nesta ordem, parando quando já houver informação suficiente:
1. Ler só o relatório `docs/tarefas/<id>-relatorio.md`.
2. `git diff main...<branch> --stat` para ver o tamanho e onde mexeu.
3. Rodar `npm run build`, `npm test` (e `test:integration` se houver) em `api/`.
4. Ler o diff apenas dos arquivos de risco: schema/migrations, guards/auth, repositories, docker/compose.
5. Aprovar → merge na `main`; ou escrever `docs/tarefas/<id>-correcoes.md` curto para o Antigravity.

Não reler arquivos que não mudaram nem o código inteiro da branch.
