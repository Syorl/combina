# Tarefa f6-00 — Repositório privado do Combina no GitHub

Executor: Antigravity

Sem branch nova: trabalhe na `main` da pasta principal **apenas para configurar o remoto e enviar**; não crie commits
de código. Relatório em `docs/tarefas/f6-00-repositorio-github-relatorio.md` (commit desse relatório na `main`).

1. Confira `gh auth status` (o usuário já fez o login). Se não estiver logado, pare e responda `BLOQUEADO`.
2. Antes de enviar, confirme que nenhum segredo vai junto: `git ls-files` não pode conter `.env` (só `.env.example`,
   `.env.prod.example`), nem `database/backups/*` além do `.gitkeep`; procure no histórico
   (`git log --all -p -S "JWT_SECRET="` etc.) por valores reais. Achou algo → pare e responda `BLOQUEADO` com o caminho.
3. `gh repo create combina --private --source=. --remote=origin --description "Combina — plataforma de eventos"`
   (se o nome estiver ocupado, use `combina-plataforma` e anote).
4. `git push -u origin main` e `git push origin --tags`. **Não** envie as branches `tarefa/*`.
5. Relatório: URL do repositório, visibilidade (deve ser privado: `gh repo view --json visibility`), número de commits
   enviados e o resultado da checagem de segredos.
