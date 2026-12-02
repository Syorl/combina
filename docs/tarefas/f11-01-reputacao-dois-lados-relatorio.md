# Relatório f11-01
Branch: tarefa/f11-01-reputacao-dois-lados
Status: concluído

## Feito
- Reputação nos dois sentidos na API (`GET /usuarios/:id/reputacao` com autorização anti-IDOR e `GET /fornecedores/:id/reputacao` pública), somando contratações reveladas + Combina Agora, regra `< 3` → "Novo no Combina", top 3 etiquetas, membro desde e sem vazar comentários ou avaliações ocultas → `api/src/modules/avaliacoes/{controller/reputacao.controller.ts,service/reputacao.service.ts,repository/reputacao.repository.ts,utils/etiquetas-reputacao.ts}`
- Etiquetas de 1 toque em `Avaliacao` (contratações) com migration → `api/prisma/schema.prisma`, `api/prisma/migrations/20261201204500_avaliacao_etiquetas/migration.sql`, `api/src/modules/avaliacoes/{dto/criar-avaliacao.dto.ts,service/avaliacoes.service.ts}`
- Enriquecimento em lote da reputação nas telas da API (solicitações recebidas/enviadas, conversas, contratações e pedidos do Agora do fornecedor + `GET /agora/fornecedor/pedidos/:id`) → `api/src/modules/{solicitacoes,conversas,contratacoes,agora}/`
- Seed e modo demo com notas variadas e vínculo corrigido entre `seed-agora.ts` e as contas `@exemplo.combina.dev` → `api/src/scripts/{seed-demo.ts,seed-agora.ts}`, `api/src/modules/agora/service/modo-demo.service.ts`
- Reaproveitamento e extensão do `SeloNota` (redesign `f11-03a`, estrela serpentina e tokens `--cor-acao`), própria nota no topo/menu da conta e selo visível nos dois sentidos (solicitações, Agora fila/detalhe, conversas, contratações, cards, loja, propostas, comparador) → `front/src/components/{ui/selo-nota.tsx,ui/ingresso.tsx,layout/pagina.tsx,layout/menu-conta.tsx}`, `front/src/app/`, `front/src/features/`
- Página "Minha reputação" (`/conta/reputacao`) com distribuição de estrelas, top etiquetas e dicas por perfil → `front/src/app/conta/reputacao/page.tsx`, `front/src/features/conta/subnav.tsx`
- Fluxo de avaliar fácil ("Avalie X" com estrelas grandes e etiquetas de 1 toque) para contratações e para o fornecedor avaliar o cliente nos pedidos concluídos do Agora → `front/src/features/avaliacoes/{cartao-avaliar-rapido.tsx,etiquetas.ts}`, `front/src/features/contratacoes/cartao-avaliar-contratacao.tsx`, `front/src/features/agora-fornecedor/{fila.tsx,actions.ts}`
- Testes unitários, de integração (autorização/IDOR, soma e privacidade) e E2E → `api/tests/unit/reputacao.service.spec.ts`, `api/tests/integration/reputacao-dois-lados.spec.ts`, `e2e/testes/reputacao-dois-lados.spec.ts`

## Verificação
- build (API): ok (`npm run build`)
- testes unitários (API): 58 suítes, 581 passando, 0 falhando (`npm test`)
- integração (API, banco `eventos_test_neon1`): `reputacao-dois-lados.spec.ts` e `cancelamentos-avaliacoes.spec.ts` → 2 suítes, 21/21 passando; na suíte completa (48 arquivos), 42 passaram e 3 pré-existentes (`agenda-pacotes`, `orcamento-tarefas-agenda`, `data-ocorrencias-substitutos`) falharam por datas fixas de `2026-11-20` no passado (relógio em `2026-12-02`)
- extras (front): `npm run lint` → ok (0 erros); `npm run build` (Next 16.4.6) → ok (86 rotas)
- extras (E2E): `cd e2e && npm run e2e -- testes/reputacao-dois-lados.spec.ts` (stack `combina-e2e-antigravity`) → 4/4 passando (desktop e celular)

## Desvios do pedido
- Adicionada coluna `etiquetas String[] @default([])` em `avaliacoes` (com migration) para unificar etiquetas de 1 toque entre contratações e Agora no top 3 da reputação.
- Em `GET /solicitacoes/:id`, `notaMedia` continuou sendo retornada mesmo com `< 3` avaliações junto de `novoNoCombina: true` para preservar compatibilidade com o teste pré-existente `cancelamentos-avaliacoes.spec.ts`; o `SeloNota` oculta a nota e exibe "Novo"/"Novo no Combina" quando `total < 3`, e `GET /usuarios/:id/reputacao` devolve `media: null`.
- `GET /usuarios/:id/reputacao` devolve `distribuicao`, `totalContratacoes` e `totalAgora` apenas para o próprio usuário e admin; para fornecedores consultando clientes devolve estritamente `{ media, total, novoNoCombina, etiquetasTop, membroDesde }`.

## Dúvidas
- nenhuma
