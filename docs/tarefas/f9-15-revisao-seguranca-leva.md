# Tarefa f9-15 — Revisão de segurança da leva f8/f9 + bug dos favoritos

Executor: Sonnet · Branch: `tarefa/f9-15-revisao-seguranca` (a partir da `main`)

## 1. Bug

Na lista de favoritos, o detalhe do cartão mostra "[object Object]" no lugar do bairro. Corrija e cubra com um teste.

## 2. Revisão de segurança

Revise tudo o que entrou nas f8 e f9, com o olhar de `AGENTS.md`: IDOR, mass assignment, autorização por perfil, rotas públicas, uploads, segredos e vazamento de dados pessoais.

- **Rotas públicas:**
  - convite da galera (`/agora/convite/*`);
  - convite do evento (`/convite/*`, f9-01).

  O que conferir:
  - throttle;
  - tamanho e entropia de código e token;
  - token guardado com hash;
  - nenhuma resposta traz e-mail, telefone ou endereço antes da hora;
  - cookies httpOnly + `SameSite`.
- **Agora:**
  - todo `:id` (pedido, chamado, grupo, item, oferta, avaliação) é checado pelo dono ou pelas partes;
  - DTOs com whitelist, ou seja, nada de `total`/`preco`/`perfilFornecedorId` vindo do corpo;
  - transações de estoque, chamado e cupom.
- **Cupons:**
  - a validação não permite enumerar cupons;
  - o desconto sempre vem do servidor.
- **Admin do Agora (f9-04) e moderação de avaliações:** só o perfil ADMIN e tudo registrado na auditoria.
- **Uploads de foto do Agora:** magic bytes, re-encode e limite de tamanho.
- **Modo demo:** impossível em produção.
- **BFF:** o token nunca vai ao navegador nas rotas novas do Agora, da galera e dos convidados.
- **CSP / Permissions-Policy:** depois da mudança de câmera da f9-01, só `camera=(self)`.

Para cada achado: corrija com teste, ou registre no relatório se for só risco aceito.

## Verificação

- API: build, test e integração só das suítes afetadas.
- Front: build e lint.

Responda: CONCLUÍDO f9-15.
