# Relatório f11-11
Branch: tarefa/f11-11-video
Status: concluído

## Feito
- Projeto Remotion em `video/` (separado do front e da API), 9 cenas, uma por bloco do roteiro f11-08b → `video/src/cenas.tsx`
- Moldura de celular, janela de navegador, selo de nota, logo → `video/src/componentes.tsx`
- Transição "picote" (faixa de ingresso com recortes e tracejado) entre todas as cenas → `video/src/picote.tsx`
- Identidade "Convite de festa": Bricolage Grotesque + Instrument Sans (copiadas de `front/src/app/fonts`), cores papel/tinta/festa/maré/serpentina → `video/src/tema.ts`
- 15 prints de `docs/redesign/{f11-03b,f11-03c,f11-03d}` em `video/public/telas/` (só os usados)
- Destaques: selo de nota (★ 4,9 Marina; ★ 4,8 cliente / Novo; ★ 5,0 fornecedor ⇄ ★ 4,9 cliente), Combina Agora (pedido digitado + etapas ao vivo), Link da Galera (votação + divisão da conta), "Do orçamento ao dia da festa." no fechamento
- `.gitignore`: `video/out/` e `video/node_modules/`

## Verificação
- render: ok, sem erro (`--concurrency=2`, ~2,5 GB livres antes)
- mp4: `video/out/combina-apresentacao.mp4` — 2min14,7s (4040 quadros), 1920×1080, 30 fps, H.264, 33,9 MB
- 4 quadros extraídos com ffmpeg (0:20, 0:50, 1:35, 2:05): texto legível, nada cortado
- api build/test: não rodados (tarefa não toca a API)

## Desvios do pedido
- Sem música nem narração (permitido).
- Votação e divisão da conta da cena 7 são cartões ilustrativos animados (não há print dessas telas); os selos de nota também são sobrepostos aos prints, porque nenhum print mostra o selo do avatar com nota.
- Não usei os prints de `fase-a` (as telas equivalentes de f11-03b/c/d são mais novas) nem as telas escuras.

## Dúvidas
- nenhuma
