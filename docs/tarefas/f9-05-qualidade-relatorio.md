# Relatório f9-05
Branch: tarefa/f9-05-qualidade
Status: concluído

## Feito
- Acessibilidade WCAG 2.2 AA (`@axe-core/playwright` em `e2e/testes/acessibilidade.spec.ts`): 0 violações sérias ou críticas nos temas claro e escuro (desktop-1280 e celular-375) em páginas públicas, cliente + Combina Agora, fornecedor e admin, além de foco visível e navegação por teclado. Principais correções: `menu-conta.tsx`, `seletor-local.tsx`, `vitrine.tsx`, `proximo-passo.tsx`, `painel-roteiro-demo.tsx`, `agora-fornecedor/painel.tsx`, `agenda-interativa.tsx`, `mapa-calor-svg.tsx`, `painel-ao-vivo.tsx`, `painel-metricas.tsx`, `painel-qualidade.tsx`, `agora/(cliente)/page.tsx`, `organizador/combos/[id]/page.tsx`.
- Desempenho e Boas Práticas: CSP aplicada em runtime via `front/src/proxy.ts` (liberando `SOCKET_URL_PUBLICA`/`NEXT_PUBLIC_SOCKET_URL` sem bloquear `ws://`), importação dinâmica de `socket.io-client` após hidratação em `conversas/ao-vivo.ts`, remoção de Server Action no primeiro render em `agora/topo.tsx`, aviso de cookies compacto para não atrasar LCP (`aviso-cookies.tsx`), dimensões/decoding em `logo-fornecedor.tsx` e `description` nas rotas do Agora.
- Estados vazios, carregamento e erro (f8/f9): revisão das telas novas, substituição de `"Carregando..."` por `<Carregando />` e `<ErroComTentar />` em `agora-fornecedor/criticas.tsx`, e esqueletos `loading.tsx` em `admin/agora`, `fornecedor/agora`, `fornecedor/combos` e `organizador/eventos/[id]/moodboard`.

## Lighthouse (mobile headless · build de produção)
| Página | Perf (Antes → Depois) | A11y (Antes → Depois) | BP (Antes → Depois) | SEO (Antes → Depois) | LCP / TBT (Depois) |
|---|---:|---:|---:|---:|---|
| Home (`/`) | 97 → **99** | 88 → **100** | 100 → **100** | 100 → **100** | 1,4 s / 30 ms |
| Combina Agora (`/agora`) | 68 → **100** | 91 → **100** | 92 → **100** | 100 → **100** | 1,2 s / 50 ms |
| Cardápio (`/agora/fornecedores/<id>`) | 100 → **100** | 90 → **100** | 92 → **100** | 100 → **100** | 1,1 s / 30 ms |
| Convite Agora (`/agora/convite/<cod>`) | 100 → **100** | 88 → **100** | 100 → **100** | 100 → **100** | 1,1 s / 30 ms |
| Convite Evento (`/convite/<cod>`) | 100 → **100** | 88 → **100** | 100 → **100** | 63 → **63*** | 1,1 s / 50 ms |

*\* `/convite/[codigo]` mantém `robots: noindex, nofollow` intencional por privacidade do link pessoal do evento.*

## Resumo do axe-core
- Baseline (antes): 19 causas-raiz `serious` — `label-content-name-mismatch` (`MenuConta`, `SeletorLocal`, `AgendaInterativa`, `MapaCalorSvg`), `color-contrast` (`Banner`, `ProximoPasso`, botões do painel Agora no tema escuro), `nested-interactive` (`MapaCalorSvg`), `scrollable-region-focusable` (tabelas e gráfico do admin Agora no celular), além de `button-name`, `heading-order` e `target-size` no `PainelRoteiroDemo`.
- Depois: **0 violações sérias ou críticas** nos 10 testes (claro/escuro × desktop-1280/celular-375).

## Verificação
- lint (`front/`): ok (`eslint .`, 0 erros/warnings)
- build (`front/`): ok (`next build`, 86 rotas + `Proxy`)
- testes: `e2e/testes/acessibilidade.spec.ts` → 10 passando, 0 falhando (`desktop-1280` e `celular-375`)
- extras: regressão de navegação/menu/local (`acesso`, `navegacao`, `navegacao-inferior`, `voltar-migalhas`, `aparencia`) → 15/16 passando (única falha pré-existente em `aparencia.spec.ts` pela cor de fundo antiga antes do redesign, em ajuste na `f11-05c`).

## Desvios do pedido
- Adicionada devDependency `@axe-core/playwright` em `e2e/package.json` para automatizar a auditoria WCAG 2.2 AA no novo spec `e2e/testes/acessibilidade.spec.ts` (sem alterar specs existentes para evitar conflito com `f11-05c`).
- Criado `front/src/proxy.ts` (removendo CSP estática de build-time do `next.config.ts`) para que `connect-src` inclua `SOCKET_URL_PUBLICA` em runtime e elimine violações de CSP no console.

## Dúvidas
- Nenhuma.
