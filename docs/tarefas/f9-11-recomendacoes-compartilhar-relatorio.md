# Relatório f9-11-recomendacoes-compartilhar
Branch: tarefa/f9-11-recomendacoes-compartilhar
Status: concluído

## Feito
- Módulo de recomendações na API (coocorrência em contratações e pedidos do Agora nos últimos 180 dias com cache de 10 min, filtro excluindo fornecedores suspensos/pendentes/com muitos cancelamentos, sem dados pessoais de outros usuários) → `api/src/modules/recomendacoes/{controller,dto,repository,service}`, `api/src/app.module.ts`, `api/tests/unit/recomendacoes.service.spec.ts`, `api/tests/integration/recomendacoes.spec.ts`
- Seção "Quem contratou X também contratou" na loja pública → `front/src/app/fornecedores/loja/[id]/page.tsx`, `front/src/features/publico/dados.ts`
- "Complete seu evento: falta..." na tela do evento e "Que tal gelo?" nos complementos do pedido do Agora e painel da galera → `front/src/app/organizador/eventos/[id]/page.tsx`, `front/src/app/agora/(cliente)/pedidos/[id]/page.tsx`, `front/src/features/agora/painel-grupo-ao-vivo.tsx`
- "Peça de novo" e "Seus favoritos perto" integrados à home do organizador (f9-07) → `front/src/features/inicio/inicio-organizador.tsx`
- Cartões Open Graph (`next/og`, `ImageResponse`, sem dados pessoais) para loja, cardápio do Agora, convite da galera e convite do evento (f9-01) → `front/src/app/fornecedores/loja/[id]/opengraph-image.tsx`, `front/src/app/api/og/loja/[id]/route.tsx`, `front/src/app/api/og/agora/[id]/route.tsx`, `front/src/app/agora/convite/[codigo]/opengraph-image.tsx`, `front/src/app/convite/[codigo]/opengraph-image.tsx`, `front/src/app/organizador/eventos/[id]/opengraph-image.tsx`
- Botão "Compartilhar" (Web Share API com fallback para cópia do link) nas telas de loja, cardápio do Agora, evento, convite da galera e convite do evento (sem expor `?t=`) → `front/src/components/ui/botao-compartilhar.tsx`, `front/src/components/ui/icones.tsx`, páginas respectivas
- Testes E2E cobrindo recomendações na loja, compartilhamento e rotas OG retornando `image/png` → `e2e/testes/recomendacoes-compartilhar.spec.ts`

## Verificação
- build: API ok (`npm run build`), Front ok (`npm run build` com Next 16.4.6)
- testes: API unitários 560 passando, 0 falhando (55 suítes); integração (`tests/integration/recomendacoes.spec.ts` em `eventos_test_f703`) 6 passando, 0 falhando
- extras:
  - `cd front && npm run lint` → ok (0 erros, 0 warnings)
  - `cd e2e && npm run e2e -- testes/recomendacoes-compartilhar.spec.ts --workers=1` → 4 passando, 0 falhando (desktop-1280 e celular-375)

## Desvios do pedido
- No cartão OG da loja do fornecedor não embutimos diretamente a imagem WebP da capa via `<img>` porque o Satori (`next/og`) não renderiza WebP de forma confiável sem conversão extra; o cartão usa layout tipográfico estilizado com nome, categoria, cidade e nota para garantir resposta 200 `image/png` estável.

## Dúvidas
- Nenhuma.
