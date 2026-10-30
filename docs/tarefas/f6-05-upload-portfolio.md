# Tarefa f6-05 — Upload seguro de imagens e portfólio do fornecedor (API + front)

Executor: Sonnet

Branch: `tarefa/f6-05-upload-portfolio`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-05-upload-portfolio-relatorio.md`.
Regras: `docs/design/combina/funcionalidades-novas.md`, seção de portfólio (e "Respostas do usuário").
Telas: `Portfolio.dc.html`, `MinhaLoja.dc.html`, `WebMinhaLoja.dc.html`, `Fornecedor.dc.html`, `WebFornecedor.dc.html`.
O Antigravity mexe em propostas/contratações/fornecedores em paralelo: no `schema.prisma` só acrescente no fim e o
mínimo de relações; em `fornecedores` toque só no necessário para incluir as fotos na resposta pública.

## API
- `FotoPortfolio`: perfilFornecedorId, arquivo (nome gerado), miniatura, largura/altura, descricaoAlt (até 200),
  tipoEvento (opcional), ordem, criadoEm. Até 30 por fornecedor.
- `POST /fornecedores/portfolio` (multipart, só FORNECEDOR dono): até 5 MB; tipo pelo **conteúdo** (magic bytes)
  JPG/PNG/WebP; reprocessar com `sharp` (remove EXIF/GPS, máx. 1920×1080, WebP q85 + miniatura 400 px); nome UUID;
  nunca usar o nome enviado. `PATCH` (descrição, tipo, ordem), `DELETE` (apaga os arquivos), `PUT .../ordem`.
- Armazenamento no volume `uploads` (já existe no compose), fora de qualquer pasta executável. Servir por
  `GET /arquivos/portfolio/:arquivo` com validação do nome (só UUID.webp), `Content-Type` fixo, `nosniff`,
  cache longo; só fotos de fornecedor APROVADO e com `descricaoAlt` aparecem na loja pública; o dono vê todas.
- Limite de taxa no upload; auditoria de upload/remoção.

## Front
Na "Minha loja"/portfólio do fornecedor: enviar várias fotos com progresso, descrição obrigatória para publicar
(aviso de pendência como no design), reordenar, remover com confirmação. Na loja pública: galeria com miniaturas e
abertura ampliada acessível. O upload passa pelo BFF (o token nunca vai ao navegador).

## Verificação
API: build, testes (unit + integração com arquivos de teste, incluindo arquivo falso com extensão .jpg, 6 MB, SVG,
foto de outro fornecedor → 404, nome com `../`). Front: build e lint. Stack local: envio e exibição funcionando pelo
navegador. Banco de teste só seu (`eventos_test_sonnet`).
