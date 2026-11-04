# Relatório f6-22-escuro-animacoes-imagens
Branch: tarefa/f6-22-escuro-animacoes-imagens
Status: concluído (silenciar conversa depende da f6-19 chegar na `main`)

## Feito
- **1. Modo escuro**: tokens em pares `light-dark()` (`styles/globals.css`: fundo, superfícies em camadas, texto, bordas, primária/links em tom claro, estados, sombras); `color-scheme` por `html[data-tema]`. Cookie `tema` (sistema/claro/escuro) lido no servidor em `app/layout.tsx` (sem piscar; `theme-color` por `generateViewport`). `SeletorTema` no menu da conta e em `/conta` ("Aparência"), troca na hora com View Transition (sem ela se reduced-motion). Mapa com tiles escurecidos por filtro só no escuro; ilustrações/logo com `var(--color-…)`; fotos com leve `brightness`; degradês sobre foto continuam escuros. Contraste: textos e links claros sobre #181B21/#0F1115 (≥ 7:1 no secundário), botão primário mantém branco sobre #D9381E (4,6:1).
- **2. Animações** (skills `motion`, `transitions`, `reduced-motion`): tokens `--mov-100/150/200/300` e `--ease-saida/entrada`; removidos overshoot e bounce (folha, toast, `subir`, `pulso`, `salto`); entrada escalonada 30 ms com teto de 6 degraus; folha e toast agora têm **saída** (150 ms, ease-in) sem bloquear Esc; backdrop com fade; cores de links/abas/campos com transição 150 ms; transição de página 150/200 ms; tudo `transform`/`opacity`. Reduced motion: sem deslocamento, escala ou confete; só fade ≤ 100 ms ou instantâneo; significado sempre também em texto/ícone.
- **3. Imagens**: API `POST/DELETE /fornecedores/marca/:tipo` (logo 512², capa 1920×640; magic bytes, `sharp`, sem EXIF, nome UUID, ≤ 5 MB, apaga a antiga) e `GET /arquivos/marca/:uuid.webp`; migration `20261101000000_marca_fornecedor` (`logo_url`, `capa_url`); `logoUrl/capaUrl` na busca, loja, favoritos (`fotoUrl`), propostas, contratações e solicitações; front: upload em `/fornecedor/perfil` (BFF `/bff/marca/[tipo]`, nginx 6 MB), `LogoFornecedor`, capa na loja/cartão/Início; sem imagem → ilustração. Foto de perfil em cabeçalho, menu, **chat** (`participantes` em `/mensagens`), **avaliações**, **equipe** e **admin/usuários**; fallback em iniciais. `seed:demo` gera logos/capas (`api/src/scripts/imagens-demo.ts`, `sharp`, sem internet; 1 a cada 7 fornecedores sem imagem) e fotos de 2 organizadores, apagando as da carga anterior; continua recusando produção.
- **4. Pendências**: "Dispositivos conectados" (âncora `#dispositivos`, item no menu, ícone, "este aparelho" em destaque, "última atividade há…", confirmação em popup); popup Avaliar e troca de e-mail conferidos (abaixo).

## Verificação
- API: `npm run build` ok; `npm test` 234; `test:integration` **270 em 21 suítes** (inclui `marca-fornecedor.spec.ts`: 5 testes: login/perfil, 512² e 1920×640 sem EXIF, trocar apaga antigo, arquivo falso/tipo/tamanho, travessia).
- Front: `lint` 0 avisos; `build` ok.
- Navegador (Chromium, API própria em banco `eventos_dev_sonnet` com `seed:demo`; 375 e 1280 px): claro e escuro em Início, marketplace, favoritos, conta, segurança, contratações, eventos; escuro em `/fornecedor/perfil` (logo e capa). Marcados OK: tema aplicado na hora e persistente após recarregar, Sistema segue `prefers-color-scheme`, dois navegadores → encerrar um (o outro vai ao login), encerrar todas as outras, popup Avaliar (evento ajustado no banco) envia e fecha, chat com avatares, lista de contratações com logo.
- Não conferido no navegador: troca de e-mail nesta rodada (sem mudança de código; coberta pela suíte `sessoes-troca-email`); telas de admin e fornecedor em claro (só escuro); contraste AA por ferramenta (só pelos valores).

## Desvios do pedido
- `light-dark()` em vez de `dark:` do Tailwind (um só conjunto de tokens; exige navegadores de 2024+).
- Rodei a API/front da worktree em portas 4100/3100 (a stack do Docker é a do checkout principal); banco temporário removido ao final.
- Nenhuma dependência nova; `api/uploads` e `.uploads-dev` fora do commit.

## Dúvidas
- f6-19 (silenciar) ainda não está na `main`: depois do merge, conferir se o botão abre no estado real (front lê `silenciada` de `/mensagens`).
- `chat.service.ts`, `fornecedores.repository.ts` e `schema.prisma` também são tocados pela f6-19/f6-21: possíveis conflitos pequenos no merge.
