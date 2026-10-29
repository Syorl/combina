# Relatório f1-02-ajustes-seguranca
Branch: tarefa/f1-02-ajustes-seguranca
Status: concluído

## Feito
- Rate limit por IP real: front repassa `X-Forwarded-For` (`front/src/lib/api.ts`); API usa `trust proxy` restrito via `TRUST_PROXY` (padrão desligado, recusa `true`/`*`/número/`0.0.0.0/0`) → `api/src/config/trust-proxy.ts`, `api/src/main.ts`
- Compose: sub-rede fixa `172.29.77.0/24`, front com IP `172.29.77.10`, api com `TRUST_PROXY=172.29.77.10`. Chamadas vindas do host (porta 4000) chegam do gateway da rede, não do IP do front, então não são confiáveis.
- Teste unitário `api/tests/unit/rate-limit-ip.spec.ts`: IPs distintos via proxy confiável não compartilham limite; header forjado sem proxy confiável é ignorado; validação do `TRUST_PROXY`
- Trava no banco de teste: recusa se o nome do banco em `DATABASE_URL_TEST` não contém `test` → `api/tests/integration/setup.ts`
- `@Perfis(...)` tipado com `PerfilUsuario` → `api/src/shared/guards/perfis.decorator.ts`

## Verificação
- api: build ok; `npm test` 26 passando; `test:integration` 14 passando (e recusou banco `eventos`)
- front: build e lint ok
- compose: `database`, `api`, `front` healthy; cadastro pelo navegador → painel ok
- Direto na API com XFF forjado: 5×401 e depois 429 (header ignorado). Do container front: IP A limitado (429), IP B ainda 401.

## Desvios do pedido
- Portas 3000/4000/5433 do host estavam ocupadas por outro projeto; testei com override temporário (3001/4001), não commitado. O teste de integração rodou no banco de teste que já estava na 5433.

## Dúvidas
- Limitação: o Next não expõe o IP da conexão; o front usa a última entrada de `X-Forwarded-For`. Em produção o front precisa estar atrás de um proxy reverso que acrescente o IP real; exposto direto na internet, o cliente forja o header e escapa do limite. Se quiser, vale um pedido para o proxy reverso/infra.
- Se a sub-rede `172.29.77.0/24` colidir com outra rede do host, trocar no compose (as duas ocorrências do IP).
