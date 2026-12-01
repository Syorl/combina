# Como retomar (pausa da cota semanal do Claude — 2026-11-06)

Pausamos porque a cota semanal do Claude chegou a 93%. A `main` está no GitHub (`cf1f49c`), verificada:
- API: build e 542 testes unitários;
- integração: 470 testes, mais Dia D e convidados;
- front: build e lint.

## Já na `main`

- **Combina Agora:** f8-01 a f8-08.
- **Leva f9:**
  - f9-01 convidados;
  - f9-02 cupons;
  - f9-03 busca;
  - f9-04 admin do Agora;
  - f9-06 auditoria;
  - f9-07 navegação iFood;
  - f9-08 respostas rápidas;
  - f9-09 Modo Dia D;
  - f9-12 stacks e2e.
- **Leva f10:** f10-01 alvos de toque e f10-05 desfazer.

## Em andamento (branch + estado)

| Worker | Branch | Tarefa | Estado |
|---|---|---|---|
| Sonnet | `tarefa/f9-15-revisao-seguranca` | Revisão de segurança + bug dos favoritos | WIP commitado (21 arquivos) |
| OpusDesign | `tarefa/f9-14-moodboard-combo` | Moodboard e Combina Combo | WIP commitado (17 arquivos) |
| Opus2 | `tarefa/f9-13-pwa-offline` | PWA offline e não perturbe | WIP commitado |
| Opus3 | `tarefa/f10-04-voltar-migalhas` | Voltar e migalhas | Recém-começada |
| Antigravity2 | `tarefa/f9-10-demo-um-clique` | Demo em 1 clique | Continua na cota do Antigravity |
| Antigravity3 | `tarefa/f9-11-recomendacoes-compartilhar` | Recomendações e cartões OG | Continua na cota do Antigravity |
| Argon | `tarefa/f10-06-onboarding-salvamento-e-jargoes` | Onboarding, "salvo há…", termos | **CONCLUÍDO**, falta revisar e juntar |

## Ainda na fila

- f9-05: polimento final (acessibilidade e Lighthouse). Deve ser a **última**.
- Ideias restantes: N2 (comparador com votação) e N9 (calendário de demanda), em `docs/ideias-brainstorm.md`.
- Vídeo de apresentação no Remotion: `docs/apresentacao/roteiro-video.md`.

## Como retomar

1. **Workers do Claude:** os terminais continuam abertos no Orca, só interrompidos. Em cada um (Sonnet, OpusDesign, Opus2, Opus3), mande: "Continue a tarefa de onde parou (há um commit wip)". Se o terminal tiver fechado, abra o Claude na worktree com `claude --continue`.
2. **Antigravity:**
   - Se tiver parado por cota: `/model` → Gemini 3.8 Flash → "Continue a tarefa …".
   - Se o terminal tiver fechado: `scripts/orca/antigravity.cmd -c` na worktree.
3. **Coordenador:** revisar e juntar a f10-06 (Argon). Depois junte as outras conforme ficarem prontas.
   - Conflitos de `schema.prisma` e `dominio.ts` são acréscimos dos dois lados. Aplique os acréscimos da branch em cima da HEAD.
   - Renomeie a migration nova para um timestamp depois da última da `main`.
