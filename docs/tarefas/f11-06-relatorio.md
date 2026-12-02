# Relatório f11-06
Branch: tarefa/f11-06-seguranca-final
Status: concluído

## Achados e ações (auditoria `cfc2194..HEAD`)

| Achado | Severidade | Arquivo | O que foi feito |
|---|---|---|---|
| Avaliações ocultadas (`ocultadaEm != null`) vazavam em `GET /contratacoes`, `GET /contratacoes/:id` e `GET /contratacoes/:id/avaliacoes` | Alta | `api/src/modules/contratacoes/repository/contratacao.select.ts`, `api/src/modules/avaliacoes/service/avaliacoes.service.ts` | Filtrado `ocultadaEm: null` no `SELECT_CONTRATACAO` e em `listarPorContratacao`, com testes unitário e de integração. |
| `GET /usuarios/:id/reputacao` retornava `403` com mensagens distintas por perfil em vez de `404` uniforme (enumeração de UUID/perfil) | Média | `api/src/modules/avaliacoes/service/reputacao.service.ts` | Unificado para `404 NotFoundException('Reputação não encontrada.')` em qualquer acesso não autorizado; testes atualizados. |
| `POST /agora/pedidos/:id/avaliar` checava status (`400`) antes de checar dono/fornecedor (`404`) | Média | `api/src/modules/agora/avaliacoes/avaliacoes-agora.service.ts` | Checagem de pertencimento movida para antes da validação de status; teste unitário adicionado. |
| `GET /solicitacoes/:id` (visão fornecedor) expunha `notaMedia` mesmo com `< 3` avaliações (`novoNoCombina`) | Média | `api/src/modules/solicitacoes/service/solicitacoes.service.ts` | `notaMedia` zerada para `null` quando `totalAvaliacoes < 3`; teste unitário adicionado. |
| Agregação de notas em recomendações incluía avaliações ocultadas e de autor `FORNECEDOR` | Média | `api/src/modules/recomendacoes/repository/recomendacoes.repository.ts` | Adicionado `autor: ORGANIZADOR` e `ocultadaEm: null` nas 3 consultas; teste unitário adicionado. |
| `CriarAvaliacaoDto` sem `@MaxLength` em `etiquetas` e sem `@IsNumber` em `nota`; erro ecoava texto arbitrário | Média | `api/src/modules/avaliacoes/dto/criar-avaliacao.dto.ts`, `api/src/modules/avaliacoes/utils/etiquetas-reputacao.ts` | Adicionados `@IsNumber`, `@IsNotEmpty` e `@MaxLength(40, { each: true })` e mensagem fixa sem eco; teste adicionado. |
| `FiltroComplementosAgoraDto.categoria` sem whitelist/tamanho + cache `Map` sem limite em `RecomendacoesService` (DoS de RAM) | Média | `api/src/modules/recomendacoes/dto/filtro-recomendacoes-agora.dto.ts`, `api/src/modules/recomendacoes/service/recomendacoes.service.ts` | Validado `categoria` com `@MaxLength(32)` + `@IsIn` e limitado cache a 500 entradas; teste adicionado. |
| `buscarLoja(id)` e rotas `/api/og/{loja,agora}/[id]` interpolavam `id` sem validar UUID (path traversal interno com `X-Combina-Interno`) | Média | `front/src/features/publico/dados.ts`, `front/src/app/api/og/loja/[id]/route.tsx`, `front/src/app/api/og/agora/[id]/route.tsx` | Validado formato UUID antes de chamar a API e retornado `404` nas rotas OG para IDs inválidos. |
| `normalizarOrigensPermitidas` aceitava curinga `*` ou URLs inválidas em CORS/WS | Baixa | `api/src/modules/chat/gateway/socket-io.adapter.ts` | Rejeitado `*` e protocolos fora de `http:`/`https:` no boot; teste unitário adicionado. |
| Aceite de contrato lia `X-Forwarded-For` cru em vez de `req.ip` | Baixa | `api/src/modules/contratacoes/controller/contratacoes.controller.ts` | Trocado para `req.ip` (respeitando `TRUST_PROXY`); teste unitário adicionado. |
| Moodboard, combos, não perturbe, privacidade Agora, CSP (`next.config.ts`), cookies BFF (`HttpOnly`/`Secure`/`SameSite=Lax`), `TRUST_PROXY=cloudrun` no rate limit, adaptador GCS (sem path traversal/bucket privado), segredos em `scripts/deploy/` e `docs/deploy-firebase.md` | — | Módulos e arquivos de deploy revisados | **ok** (nenhum achado). |

## `npm audit --omit=dev`
- `front/`: **0 vulnerabilidades**.
- `api/`: **4 vulnerabilidades High** remanescentes:
  - `nodemailer` (`<=10.1.3`, 3 advisories High de SMTP/addressparser/ReDoS): correção requer major breaking (`nodemailer@10.6.2`).
  - `effect` (`<=3.22.0`, 1 advisory High ReDoS, transitiva de `@prisma/config` via `prisma@7.10.1`): apenas CLI/config de migrations, não exposto a entrada de usuário; `npm audit fix --force` faria downgrade breaking para `prisma@6.12.0`.

## Verificação
- build: `api` (`npm run build`) ok; `front` (`npm run lint` + `npm run build`) ok.
- testes: unitários `api` 616 passando, 0 falhando (61 suítes, incluindo `api/tests/unit/seguranca-f11-06.spec.ts`).
- extras: integração `api` (`reputacao-dois-lados`, `moodboard-combos`, `recomendacoes`, `avaliacoes-favoritos`, `solicitacoes-propostas-contratacoes`, `seguranca-leva-f8-f9`) → 42/42 passando (6 suítes).

## Desvios do pedido
- Em `api/tests/integration/reputacao-dois-lados.spec.ts`, foi sobrescrito `ThrottlerGuard`/`ThrottlerStorage` (mesmo padrão de `seguranca-leva-f8-f9.spec.ts`) porque o 6º teste elevou os cadastros do `beforeEach` acima do limite `auth-ip` de 30/min.

## Dúvidas
- Avaliar em tarefa dedicada o upgrade de `nodemailer` (`7.x` → `10.6.2`) caso o modo `EMAIL_MODO=smtp` seja ativado em produção.
