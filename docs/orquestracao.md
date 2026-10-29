# Fluxo de orquestração

## Papéis

| Papel | Quem | Onde (Orca) | Faz |
|---|---|---|---|
| **Coordenador** | Claude Opus | `main` (pasta do repo) | Conversa com o usuário, quebra o trabalho em tarefas, despacha, revisa, decide e faz merge. Quase não escreve código. |
| **Worker Antigravity** | `agy` (Gemini, plano Google AI Pro) | worktree `Antigravity` | Regras de negócio da API: módulos, schema/migrations, DTOs, testes. |
| **Worker Sonnet** | Claude Code com `--model sonnet` | worktree `Sonnet` | Áreas do Claude: segurança, front-end, Docker. |
| **Usuário** | você | — | Define prioridades, responde as decisões de negócio, aprova merges sensíveis. |

O Opus só implementa direto quando a tarefa for pequena demais para valer o despacho
(ex.: ajustar uma linha) ou crítica de segurança que exija o modelo mais forte.

## Ciclo de uma tarefa

```
usuário pede ──► Coordenador escreve docs/tarefas/<id>.md (Executor + Branch + Pronto quando)
                      │
                      ▼
          scripts/orca/delegar.sh <worker> <id>      (digita no painel do worker, você vê ao vivo)
                      │
                      ▼
          Worker: branch a partir da main → implementa → build/testes → <id>-relatorio.md → commit
                      │
                      ▼
          Coordenador: revisão econômica (CLAUDE.md)
                ├── ok ──────────► merge na main → próxima tarefa
                ├── ajustes ─────► docs/tarefas/<id>-correcoes.md → delegar de novo
                └── decisão ─────► pergunta ao usuário (regras de negócio) → atualiza especificação
```

## Regras

1. **Uma tarefa por worker por vez.** Dois workers podem rodar em paralelo, desde que as tarefas
   não mexam nos mesmos arquivos (a divisão de áreas do `AGENTS.md` garante isso na maioria dos casos).
2. **Toda tarefa sai da `main` atualizada** (`git switch -c <branch> main` dentro da worktree do worker;
   as worktrees compartilham as branches, então a `main` já está atualizada após o merge).
3. **O relatório é a interface.** O coordenador lê o relatório antes de qualquer código.
4. **Nada vai para a `main` sem build e testes passando** no checkout da `main` depois do merge.
5. **Decisões de negócio são do usuário.** Os workers listam dúvidas; o coordenador não inventa regra.
6. **Comunicação livre** (perguntas rápidas, sem tarefa): `scripts/orca/delegar.sh <worker> --msg "..."`.

## Nomes

- Tarefas: `docs/tarefas/<fase>-<n>-<assunto>.md`, ex.: `f1-01-eventos-crud.md`.
- Branches: sempre `tarefa/<id>` (o script de despacho usa essa convenção), ex.: `tarefa/f1-01-eventos-crud`.

## Preparar os workers no Orca (uma vez)

- **Antigravity:** worktree `Antigravity`, terminal rodando `agy` (modo `auto`).
- **Sonnet:** crie uma worktree chamada `Sonnet` e rode `claude --model sonnet` no terminal dela.
  Não use `--dangerously-skip-permissions`; o modo auto já cobre o necessário.
