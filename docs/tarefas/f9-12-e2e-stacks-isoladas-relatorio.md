# Relatório f9-12-e2e-stacks-isoladas
Branch: tarefa/f9-12-e2e-stacks-isoladas
Status: concluído

## Feito
- `e2e/scripts/ambiente.cjs`: projeto (`E2E_PROJETO`, padrão `combina-e2e-<slug da pasta da worktree>`), portas (`E2E_PORTA_FRONT` 3301–3399 e `E2E_PORTA_API` 4301–4399, por hash do projeto, nunca 3300/4300) e sub-rede (`E2E_SUBREDE`, 172.29.101–199.x; a antiga fixa 172.29.78.x também colidiria entre stacks).
- `stack.mjs` passa `-p <projeto>` e as variáveis ao compose, imprime a identidade da stack no começo (`npm run e2e`, `stack:subir`, `stack:descer`) e repassa `E2E_URL`/`E2E_API` ao Playwright.
- `docker-compose.e2e.yml` usa as variáveis (com os valores antigos como padrão para uso manual); `playwright.config.ts`, `testes/base.ts`, `popup-acesso.spec.ts` e `carga/turma.mjs` deixaram de ter 3300/4300 fixos.
- Documentação: `e2e/README.md` (novo) e seção "Testes e2e" no `AGENTS.md`.

## Verificação
- Duas stacks ao mesmo tempo (`combina-e2e-sonnet` em 3369/4369 e `combina-e2e-par-b` em 3338/4338), com a stack antiga `combina-e2e` de outro worker (3300/4300) também no ar e intocada.
- `legal.spec.ts` e `acesso.spec.ts` (login real) rodados em paralelo, um em cada stack: 4/4 passando em cada.
- As duas minhas foram derrubadas; a antiga continua de pé.

## Desvios do pedido
- Acrescentei a sub-rede por stack: o compose fixava `172.29.78.0/24`, o que impediria duas stacks de subir juntas.

## Dúvidas
- nenhuma
