# Tarefa f7-08 — API pública para as vitrines (SEO) e dados do comparador

Executor: Antigravity

Branch: `tarefa/f7-08-api-vitrine-publica` (a partir da `main`; roda em paralelo com outras tarefas da API)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-08-api-vitrine-publica-relatorio.md`.
Pedido vindo do relatório da f7-06: as páginas públicas (`/fornecedores/[uf]/[cidade]/...`) ficam vazias porque a API
exige login.

- `GET /publico/fornecedores?municipioId=&categoria=&bairroId=&pagina=`: sem login, **só fornecedores aprovados**,
  campos públicos (nome comercial, categoria, logo/capa, cidade/UF, bairro, nota média, total de avaliações, selos,
  `precoAPartirDe` se existir), sem `favorito`, sem dono, sem contato, sem coordenada exata. Throttle mais restrito
  (ex.: 30/min por IP). Paginação com limite máximo.
- `GET /publico/fornecedores/:id` (loja pública, mesmos cuidados; não aprovado → 404) e
  `GET /publico/fornecedores/:id/avaliacoes` (só avaliações publicadas e não ocultadas; nome do autor abreviado).
- `GET /publico/vitrines`: lista (uf, cidade, categoria, bairro) que têm pelo menos 1 fornecedor aprovado, para o
  sitemap.
- Comparador: incluir `respondeuEmMinutos` (proposta − solicitação) nas propostas devolvidas ao organizador.
- Reaproveite as consultas existentes; nada de duplicar regra de aprovação.

## Paralelo
No `schema.prisma` (se precisar) só acrescente no fim; não altere módulos fora de fornecedores/avaliações/propostas.
Banco de teste exclusivo: `.../eventos_test_f704`.

## Testes
Integração: sem token funciona; não aprovado não aparece (lista e 404 na loja); campos privados ausentes; avaliações
ocultadas fora; vitrines só com fornecedor aprovado; `respondeuEmMinutos` correto. build/test/test:integration passam.
