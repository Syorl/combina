# Tarefa f11-08: ajustes finais antes da entrega

Siga o `AGENTS.md` e responda em PT-BR. Cada parte tem a sua branch, a partir da `origin/main`, e o seu relatório (`docs/tarefas/f11-08<letra>-relatorio.md`).

## f11-08a, API do Link da Galera (executor: Neon-1)
Estes problemas apareceram na f11-05c; o front contorna hoje.
- `GET /agora/convite/:codigo` deve ler o cabeçalho `X-Participante` (token do participante) e devolver `meuParticipante` (id, apelido, presença e voto) quando o token for válido **para aquele grupo**.
  - Token de outro grupo ou inválido: o convite responde normalmente, sem `meuParticipante`, e sem erro que vaze informação.
- `GET /agora/grupos/:id` deve devolver `criadoEm`.
- Feito isso, ajuste o front para usar esses campos e remova os contornos (`features/agora/normalizar.ts`, `convite-ao-vivo.tsx`), sem quebrar o e2e `agora-galera`.
- Escreva um teste de integração para cada caso, incluindo o token de outro grupo.

## f11-08b, roteiro do vídeo atualizado (executor: Claude, worktree OpusDesign)
O `docs/apresentacao/roteiro-video.md` foi escrito antes do redesign "Convite de festa", da reputação nos dois sentidos (f11-01), do Agora/Link da Galera, dos combos e do deploy grátis.
- Reescreva o roteiro (~6 min) com o app de agora:
  - telas e nomes de botões reais;
  - o selo de nota visível nos dois lados;
  - "Avalie X";
  - o trilho e a barra com o botão "Agora".
- Escreva um spec Playwright **separado** (`e2e/capturas/roteiro-video.spec.ts`, fora da pasta `testes/` para não entrar no e2e). Ele grava cada cena do roteiro em vídeo headless:
  - `video: 'on'`;
  - 1280×720 e 390×844;
  - destino `docs/apresentacao/capturas/` (ignore os `.webm` no git se passarem de 5 MB cada).
- **Memória curta na máquina:** só suba a sua stack e rode o spec se houver pelo menos 3 GB livres (`Get-CimInstance Win32_OperatingSystem`). Use `--workers=1` e derrube a stack ao terminar. Se não houver memória, entregue o roteiro e o spec sem rodar e registre isso no relatório.
- Nada de janelas na tela do usuário (sem `--headed`, `--ui` nem `show-*`).
