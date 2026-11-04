# Relatório f7-06-design-comparador-seo
Branch: tarefa/f7-06-design-comparador-seo
Status: concluído (vitrines públicas dependem de rota pública na API, ver Dúvidas)

## Feito
- **1. Comparador** → `app/organizador/eventos/[id]/comparar/page.tsx`, CSS `.comparador` em `globals.css`. Tabela real (leitor de tela lê critério × fornecedor) desenhada como colunas-cartão: logo, cidade, selos (Verificado, Menor preço, Melhor nota), valor total (+ diferença para a mais barata), sinal, saldo, o que inclui/não inclui, validade (aviso "vence em N dias"), distância até o evento, tempo de resposta, disponibilidade, nota, cancelamentos, política e "Aceitar proposta" com confirmação. Destaques só aparecem quando há diferença real. Celular: coluna de critérios `sticky` e cartões com scroll-snap, um por vez, com fresta do próximo. Selo, distância (centros dos municípios, haversine) e tempo de resposta (proposta − solicitação) vêm de rotas existentes (`/fornecedores/:id`, `/localidades/:ibge`, `/solicitacoes/enviadas`); se falharem, mostram "—".
- **2. Páginas públicas (SEO)** → `app/fornecedores/{layout, [uf]/[cidade], [uf]/[cidade]/[segmento], [uf]/[cidade]/[segmento]/[bairro], loja/[id]}`, `features/publico/{dados.ts, listagem.tsx, componentes.tsx}`, `app/sitemap.ts`, `app/robots.ts`, `lib/site.ts`, `metadataBase` no layout raiz. `segmento` = categoria (`/sp/sao-paulo/buffet`) ou bairro (`/sp/sao-paulo/pinheiros`); com 4 segmentos, categoria + bairro. Cidade/bairro resolvidos pelas rotas públicas de localidades (inexistente → 404). `generateMetadata` (título, descrição, canônico, Open Graph), JSON-LD `BreadcrumbList`, `ItemList` de `LocalBusiness` com `AggregateRating` (só com avaliações) e `GeoCircle`; nomes escapados (`<` → `<`). Vitrine vazia ou restrita → `noindex, follow`. Dados sem cookie/sessão, cache de 10 min. Sitemap derivado da lista (só vitrines com fornecedor) e robots bloqueando áreas logadas, BFF e API.
- **3. Pendências da f6-26** → `components/ui/lista-animada.tsx` (`ListaAnimada`/`ItemAnimado`: `AnimatePresence mode="popLayout"` + `layout="position"`), aplicada em favoritos, checklist (tarefas), notificações e propostas da solicitação (abertas primeiro: ao recusar, desce com animação). Itens continuam renderizados no servidor. Cascata da primeira pintura em CSS (`anim-cascata`, `backwards`, que não prende o transform), Motion só para saída, reordenação e itens novos.

## Verificação
- front: `lint` 0 avisos; `build` ok. API não alterada (só `front/`), então não rodei `npm test` da API.
- Navegador (Playwright, 375 e 1280, claro e escuro): vitrine, categoria, loja e comparador sem rolagem horizontal e sem erro de página; no deslize a coluna de critérios fica fixa (x 19→16 px, scrollLeft 433). Favoritos: desfavoritar → item em fade (opacidade 0,98 aos 120 ms) e depois sai da lista (2 → 1), base restaurada no fim.
- Lighthouse 12.6 (SEO / Acessibilidade): cidade 100/100, cidade+categoria 100/100, loja 100/100, em celular e desktop. O contraste do chip ativo no escuro estava em 96 e foi corrigido.
- Como testei: a API ainda exige login em `/fornecedores`, então para ver as vitrines com dados usei um proxy local que injetava o token de um organizador demo; a rota de comparação também veio desse proxy (3 propostas sintéticas com fornecedores reais), porque a base demo não tem proposta em aberto. Com a API real, a vitrine mostra o convite para entrar e fica em `noindex`.

## Desvios do pedido
- Nenhuma dependência nova. A rota da loja pública é `/fornecedores/loja/[id]` (o segmento fixo ganha de `[uf]`).
- `SITE_URL` (env, padrão `http://localhost:3000`) é usado no canônico, no OG e no sitemap. Não mexi no compose porque a tarefa é só `front/`.

## Dúvidas
- **API (Antigravity + segurança):** `GET /fornecedores` e `GET /fornecedores/:id` exigem `JwtAuthGuard`, então as vitrines públicas e o sitemap ficam vazios/`noindex` até existir uma versão pública com auth opcional, que devolva só aprovados, sem o campo `favorito` e com rate limit. Também faltam `GET /fornecedores/:id/avaliacoes` público (comentários na loja) e o campo "Respondeu em" na rota de comparação (hoje é calculado no front).
- `SITE_URL` precisa entrar no `docker-compose`/ambiente de produção.
