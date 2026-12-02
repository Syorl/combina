# Tarefa f11-11: vídeo de apresentação em Remotion (executor: Claude, worktree Antigravity2)

**Prazo duro: o vídeo renderizado precisa estar pronto até as 15h30 de hoje (02/12).** A entrega é às 17h. Prefira um vídeo simples e terminado a um ambicioso pela metade.

Siga o `AGENTS.md` e responda em PT-BR. Trabalhe na branch `tarefa/f11-11-video`. O relatório vai em `docs/tarefas/f11-11-relatorio.md`.

## O que fazer
- Crie um projeto Remotion em `video/`, na raiz do repo, separado do front e da API. Comece carregando as skills `remotion:remotion-best-practices` e `remotion:remotion-create`.
- Siga a estrutura de `docs/apresentacao/roteiro-video.md`, a versão nova da f11-08b. O vídeo deve ter **de 2 a 3 min**; o roteiro tem ~6 min, então condense: uma cena por bloco do roteiro, com o essencial.
- **Material, sem subir a stack:** use os prints que já existem em `docs/redesign/{fase-a,f11-03b,f11-03c,f11-03d}/` (375 e 1280 px, claro e escuro).
  - Copie só os que forem usados para `video/public/`.
  - Mostre as telas de celular dentro de uma moldura de aparelho e as de desktop numa janela de navegador simples.
  - Anime com movimentos suaves: deslizar, zoom leve e troca de tela.
- **Identidade:** a mesma do app, o "Convite de festa".
  - Fontes Bricolage Grotesque (títulos) e Instrument Sans (texto), que estão em `front/`.
  - Cores: papel `#F6F3FA`, tinta `#22163A`, festa `#D6246E`, maré `#0B7A71` e serpentina `#FFC23D`.
  - O picote do `Ingresso` pode ser um motivo visual nas transições.
- **Textos na tela:** frases curtas em PT-BR para cada cena. O vídeo não tem narração; o usuário pode narrar por cima.
  - Destaques obrigatórios: reputação nos dois sentidos, com o selo de nota visível; o Combina Agora e o Link da Galera; e o "do orçamento ao dia da festa".
- **Sem música com direitos autorais.** Sem música é aceitável.
- **Render:** 1920×1080, 30 fps, H.264, saída em `video/out/combina-apresentacao.mp4`.
  - **A máquina tem pouca memória:** use `--concurrency=1` ou `2`, e antes confira se há pelo menos 2 GB livres.
  - Não abra o Remotion Studio nem janelas na tela do usuário. Renderize só pela CLI.
- **Git:** coloque `video/out/` e `video/node_modules/` no `.gitignore` e commite só o código e os assets.

## Verificação
- O render termina sem erro.
- Extraia 4 quadros do mp4 (ffmpeg, ou `npx remotion still` em frames escolhidos), olhe e confira se o texto está legível e nada está cortado.
- No relatório: duração, tamanho do arquivo e o caminho do mp4.
