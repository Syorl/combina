# f11-09 — Verificação final (e2e) — CONCLUÍDO (escopo reduzido)

Branch: `tarefa/f11-09-e2e-final`. Por falta de memória na máquina (o Brave do deploy fica aberto), o e2e completo
não chegou ao fim. O coordenador reduziu o escopo: rodar só os 2 specs que falharam, no desktop.

## Histórico
- Tentativa 1: `@axe-core/playwright` faltando no node_modules (resolvido com `npm ci`); parada com ~1,27 GB livres.
- Tentativa 2 (132 testes, `--workers=1`, headless): parada no teste 43 com 886 MB livres. 41 ok, 2 falhas.
- Tentativa 3: só `agora-galera.spec.ts` + `legal.spec.ts`, projeto `desktop-1280`, `--workers=1`.

## Contagem
| Rodada | Passou | Falhou | Não rodou |
|---|---|---|---|
| Antes (e2e completo, interrompido) | 41 | 2 | 89 |
| Depois (os 2 specs, desktop) | 5 | 0 | — |

Os 89 testes restantes e o projeto `celular-375` não rodaram nesta tarefa.

## Falhas e correções
1. **App:** `agora-galera.spec.ts:4` — depois de "Salvar divisão da conta" o painel do grupo caía em "Algo deu errado"
   (`TypeError: Cannot read properties of undefined (reading 'filter')`). O socket `agora:grupo` manda só o aviso
   (`{ acao, id, codigo, ...dados }`), mas `painel-grupo-ao-vivo.tsx` trocava o estado `grupo` pela carga, que não tem
   `participantes`. Correção: ao receber o evento do grupo, o painel busca o grupo de novo com `buscarGrupoAgora`
   (a mesma action da página, que já exige o perfil ORGANIZADOR) e ignora o resultado se o componente já desmontou.
   Isso também afetava o painel ao vivo sempre que um convidado entrava, votava ou marcava presença.
2. **Teste:** `legal.spec.ts:24` — o link do aviso de cookies passou a se chamar "Privacidade" (texto encurtado de
   propósito no commit de perf 3cd0910). O teste agora procura `Privacidade` com nome exato; o href continua conferido.

## Observações
- A rodada completa sobrescreve os PNGs de `docs/auditoria/` (spec de auditoria); descartei essas mudanças.
- `convite-ao-vivo.tsx` mistura a mesma carga do evento no estado do convite. Não quebra (só acrescenta chaves), mas
  não atualiza votos nem presenças dos outros. Fica como sugestão: fazer o mesmo que no painel.
- Capturas do vídeo: puladas (pedido do coordenador). Stack derrubada no fim.
