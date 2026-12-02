# Vídeo de apresentação do Combina (Remotion)

Vídeo de ~2min15s, 1920×1080, 30 fps, sem narração e sem música, seguindo `docs/apresentacao/roteiro-video.md`
(uma cena por bloco). Usa os prints de `docs/redesign/` copiados para `public/telas/`.

```bash
npm i
npx remotion render CombinaApresentacao out/combina-apresentacao.mp4 --codec=h264 --concurrency=2
```

- `src/cenas.tsx`: as 9 cenas e a duração de cada uma.
- `src/componentes.tsx`: moldura de celular, janela de navegador, selo de nota, títulos.
- `src/picote.tsx`: transição com o picote do `Ingresso`.
- `src/tema.ts`: cores e fontes do "Convite de festa".
