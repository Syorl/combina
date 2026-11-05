# Tarefa f7-19 — Polimento geral para o vídeo de apresentação

Executor: OpusDesign

Branch: `tarefa/f7-19-design-polimento-video` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-19-design-polimento-video-relatorio.md`. **Só `front/`.**
O usuário vai gravar o vídeo seguindo `docs/apresentacao/roteiro-video.md`. Percorra **cada cena do roteiro**, em
1280 e 375 px, claro e escuro, com a carga `seed:demo`, e deixe tudo impecável:

- Rode `vectorlab-ux-skills:ux-audit` e `design-skills:accessibility-audit` nas telas do roteiro e corrija o que achar
  (espaçamentos, hierarquia, alinhamentos, textos cortados, estados vazios, carregamentos que piscam, contraste,
  foco, ícones inconsistentes, microcopy).
- Transições entre as cenas do roteiro coerentes (View Transitions/Motion), sem saltos de layout (CLS).
- Revise o herói da mão com o celular e os números vivos com os dados reais do seed.
- Não mexa nas caixas de seleção (Argon, f7-18) nem em limites/segurança/e2e (Sonnet, f7-17).

Entregue capturas de antes/depois por cena em `docs/design/capturas/f7-19/` e liste no relatório o que mudou por cena.
Build e lint verdes.
