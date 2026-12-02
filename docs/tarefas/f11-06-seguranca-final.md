# Tarefa f11-06: passada de segurança final (executor: Neon-2)

O código novo desde a f9-15 entrou na `main`: reputação (f11-01), armazenamento, CORS, CSP e cookie do deploy (f11-02), e as correções da f11-05. Revise esse código com olhar de atacante. Siga o `AGENTS.md`, responda em PT-BR e trabalhe na branch `tarefa/f11-06-seguranca-final`.

## O que revisar
1. **IDOR e autorização** em todo endpoint novo ou alterado (`git log --since=2026-12-01 -- api/src`): o guard certo, `@Perfis`, a checagem de dono ou de membro ativo, e a resposta 404 em vez de 403 quando a existência do recurso não pode vazar.
2. **Dados vazados** nas respostas enriquecidas com a reputação (solicitações, conversas, contratações, Agora): nada de e-mail, telefone, comentário oculto ou nome de quem avaliou fora do que já é público.
3. **Mass assignment** nos DTOs novos (`etiquetas` e outros): `whitelist`/`forbidNonWhitelisted` e limite de tamanho das strings.
4. **Deploy:**
   - CORS e WebSocket só aceitam as origens configuradas;
   - CSP sem `unsafe-eval` em produção;
   - cookie `Secure`, `HttpOnly` e `SameSite`;
   - `TRUST_PROXY` não deixa forjar o IP do rate limit;
   - adaptador GCS sem path traversal e sem bucket público;
   - nenhum segredo nos scripts de `scripts/deploy/` nem em `docs/deploy-firebase.md`.
5. Rode `npm audit --omit=dev` em `api/` e em `front/`, e liste o que sobrou.

## Entrega
- Corrija o que achar, com um teste para cada correção.
- O relatório (`docs/tarefas/f11-06-relatorio.md`) traz uma tabela: achado, severidade, arquivo e o que foi feito. Se não achar nada num item, escreva "ok".
- Verificação: build, `npm test` e a integração das suítes que você mexeu.
