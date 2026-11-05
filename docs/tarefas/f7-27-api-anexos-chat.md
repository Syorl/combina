# Tarefa f7-27 — API: anexos no chat (fotos e PDF)

Executor: Antigravity

Branch: `tarefa/f7-27-api-anexos-chat` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-27-api-anexos-chat-relatorio.md`.
Hoje o chat só aceita texto. O usuário quer poder mandar fotos e arquivos (ex.: referência de decoração, orçamento em PDF).

- Mensagem pode ter até 4 anexos: imagens (JPEG/PNG/WebP, até 8 MB) e PDF (até 10 MB). **Reaproveite o pipeline
  seguro de upload que já existe** (portfólio/logo/foto de perfil): conferência por magic bytes (não pela extensão),
  imagens reprocessadas com `sharp` (sem EXIF, largura máx. 1600 px + miniatura 320 px), nomes UUID, fora da pasta
  pública. PDF: confere assinatura `%PDF-`, guarda como está, nunca é renderizado no servidor.
- Rotas: `POST /solicitacoes/:id/mensagens` aceita `multipart/form-data` (texto opcional se houver anexo);
  `GET /solicitacoes/:id/anexos/:anexoId` (e `/miniatura`) **só para as partes da conversa** (terceiro → 404), com
  `Content-Disposition` seguro, `X-Content-Type-Options: nosniff` e PDF como `attachment`.
- Mensagens devolvem `anexos: [{ id, tipo, nome, tamanho, largura?, altura? }]`; o socket `mensagem:nova` também.
  Prévia da conversa: "📷 Foto" / "📄 Arquivo" quando não há texto.
- Mensagem ocultada pela moderação oculta também os anexos. Exclusão de conta (LGPD) apaga os arquivos dela.
- Throttle de envio de anexos (ex.: 20/min por usuário).

Banco de teste `.../eventos_test`. Testes de integração: envio com imagem e PDF, arquivo disfarçado (extensão .jpg
com conteúdo de outro tipo) → 400, acima do limite → 413, terceiro não baixa (404), EXIF removido, moderação oculta
anexo. `npm run build`, `npm test`, `npm run test:integration` passam.
