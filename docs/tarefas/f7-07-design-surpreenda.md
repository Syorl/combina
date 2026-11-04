# Tarefa f7-07 — "Me surpreenda": a experiência marcante do Combina

Executor: OpusDesign

Branch: `tarefa/f7-07-design-surpreenda` (depois da f7-06, a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-07-design-surpreenda-relatorio.md`. **Só `front/`.**

O usuário pediu, com estas palavras, algo que o **surpreenda** no design, com liberdade para usar skills. Você tem
carta branca criativa dentro das regras abaixo. **O Sonnet tem prioridade**: não mexa nos arquivos que ele estiver
alterando na tarefa dele (veja `git log` das branches `tarefa/*` abertas) e, havendo dúvida, escolha outra tela.

## Direção
Transforme o Combina de "app bem feito" em "app que dá vontade de mostrar para alguém". Sugestões (escolha, combine,
vá além):
- **Página inicial pública** (visitante sem conta) cinematográfica: hero com composição tipográfica forte, cena
  ilustrada/animada dos tipos de evento (festa, casamento, corporativo) com rolagem guiada (scroll-driven animations
  do CSS ou Motion `useScroll`), números vivos da plataforma, depoimentos, CTA claro.
- **Jornada do evento** como uma linha do tempo viva: progresso, marcos animados, confete discreto ao fechar uma
  contratação/pagar o sinal, contagem regressiva bonita.
- **Onboarding** em 3 passos com escolhas visuais (tipo de evento, data, cidade/bairro) que já criam o evento.
- **Loja do fornecedor** editorial: capa em paralaxe leve, galeria imersiva, pacotes em cartões elegantes, avaliações
  com destaque, botão de pedir orçamento sempre à mão.
- **Detalhes que encantam**: estados vazios com personalidade, transições entre telas coerentes, cursor/realce no
  computador, ícones e ilustrações consistentes, tipografia com hierarquia afinada, modo escuro tão bonito quanto o
  claro.

## Regras
- Sistema visual do Combina (tokens, vidro, motion) é a base; evolua-o em vez de criar outro. Documente o que mudou
  em `docs/design/combina/README.md`.
- Desempenho: LCP bom no celular, nada de vídeo pesado ou bibliotecas grandes novas (Motion já existe; 3D só se for
  leve e opcional). JS da primeira carga cresce no máximo ~30 kB gz.
- Acessibilidade AA, teclado, `prefers-reduced-motion` e `prefers-reduced-transparency` respeitados.
- Sem copiar marca, layout ou ilustração de outro produto; ilustrações próprias (SVG) ou geradas localmente.
- Entregue em commits pequenos por tela, para o coordenador revisar e fazer merge em partes.

Use as skills `frontend-design:frontend-design`, `design-superpowers:creative`, `design-skills:design-elevation`,
`vectorlab-ux-skills:motion`, `vectorlab-ux-skills:transitions`, `vectorlab-ux-skills:reduced-motion` e, no fim,
`vectorlab-ux-skills:ux-audit` e `design-skills:accessibility-audit`.

## Verificação
Build e lint; navegador em 375 e 1280 px, claro e escuro, com capturas de tela antes/depois listadas no relatório
(salve em `docs/design/capturas/f7-07/`). Tamanho do JS antes/depois.
