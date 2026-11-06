# Testes de ponta a ponta (Playwright)

Cada worktree (cada worker) tem a **própria stack** de e2e: projeto do compose, portas e rede próprios, banco em memória.
Assim dois workers rodam e2e ao mesmo tempo sem derrubar um ao outro nem trocar a carga do banco no meio dos testes.

## Como rodar

```bash
cd e2e
npm ci                 # uma vez
npm run e2e            # derruba, sobe a stack desta worktree, roda os testes e derruba de novo
npm run e2e -- testes/legal.spec.ts   # só um arquivo
npm run stack:subir    # sobe e deixa no ar (para rodar `npx playwright test` à mão)
npm run stack:descer   # derruba só a stack desta worktree
```

Todo comando começa mostrando a identidade da stack, por exemplo:

```
Stack de e2e: projeto "combina-e2e-sonnet" · front http://localhost:3369 · API http://localhost:4369 · rede 172.29.169.0/24
```

## Como o projeto e as portas são escolhidos

Tudo sai de `scripts/ambiente.cjs` (usado pelos scripts, pelo `playwright.config.ts`, pelos testes e pela carga):

| Variável | Padrão |
|---|---|
| `E2E_PROJETO` | `combina-e2e-<slug da pasta da worktree>` |
| `E2E_PORTA_FRONT` | `3300 + n` (n de 1 a 99, hash do projeto) |
| `E2E_PORTA_API` | `4300 + n` |
| `E2E_SUBREDE` | `100 + n` (rede `172.29.<n>.0/24`, usada para o IP fixo do front) |

Os padrões nunca caem em 3300/4300 nem em `172.29.78.x` (os valores fixos antigos). Se duas pastas tiverem o azar de
cair no mesmo `n` (1 chance em 99), defina `E2E_PORTA_FRONT`, `E2E_PORTA_API` e `E2E_SUBREDE` em uma delas.

`E2E_URL` e `E2E_API` (opcionais) apontam os testes para uma stack que já esteja no ar em outro endereço.

## Regras

- Nunca use `docker compose -p combina-e2e ...` na mão: use os scripts, que passam o `-p` certo.
- O modo demo do Agora só liga nesta stack, pela chave dupla `AGORA_DEMO=1` + `AGORA_DEMO_E2E=1` do compose.
- Senha e segredos de teste ficam em `e2e/.estado/` (fora do git), um por worktree.
