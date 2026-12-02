# Tarefa f11-12: README e documento de entrega (executor: Neon-2, worktree Argon)

**A entrega é hoje (02/12) às 17h. Este documento precisa estar pronto até as 14h.**

Siga o `AGENTS.md` e responda em PT-BR. Trabalhe na branch `tarefa/f11-12-entrega`, a partir da `origin/main`. É uma tarefa **só de documentação**: não mexa em código.

## O que escrever
1. **`README.md` da raiz**, revisado para quem vai avaliar o trabalho:
   - O que é o Combina, em 3 linhas.
   - Prints: use 3 ou 4 dos que estão em `docs/redesign/` (celular e desktop, claro e escuro).
   - Funcionalidades principais em lista curta. Confira cada item no código ou em `docs/levantamento-entrega.md`; não invente nada. Entram, entre outras:
     - busca de fornecedores perto;
     - orçamento → proposta → comparação → contrato;
     - chat em tempo real;
     - reputação nos dois sentidos;
     - Combina Agora e Link da Galera;
     - combos;
     - Dia D;
     - painel admin.
   - Stack: NestJS, Prisma, PostgreSQL, Next.js 16, Socket.IO, Docker e Playwright.
   - **Como rodar localmente** com o Docker Compose, comando por comando. Teste os comandos lendo os arquivos reais (`docker-compose.yml`, `package.json`, `.env.example`). As contas de exemplo vão pelo e-mail, e a senha é a `SEED_SENHA` do `.env`. **Nunca escreva senha real no README.**
   - Links para `docs/deploy-gratis.md`, `docs/especificacao.md` e `docs/apresentacao/roteiro-video.md`.
2. **`docs/entrega.md`**, o resumo técnico para a banca:
   - Arquitetura: um diagrama simples em Mermaid com front/BFF, API, banco, storage e WebSocket.
   - Segurança aplicada: JWT em cookie httpOnly, guards por perfil, checagens contra IDOR, rate limit, CSP e validação de DTOs. Cite as passadas f9-15 e f11-06.
   - Qualidade: os números reais de testes unitários, de integração e e2e, do axe e do Lighthouse. Pegue esses números dos relatórios em `docs/tarefas/` (f9-05, f11-05*, f11-06, f11-07). Se um número não estiver lá, escreva "ver relatório", sem inventar.
   - Deploy: o caminho grátis sem cartão (Vercel, Render, Neon, Supabase e UptimeRobot) e o porquê.
   - Limitações conhecidas: o pagamento é simulado; o `npm audit` deixou alertas no nodemailer e no effect, explicados no relatório da f11-06; e a API no Render grátis precisa do ping para ficar acordada.

## Verificação
- Todos os links relativos do README e do `entrega.md` apontam para arquivos que existem (confira por script).
- O Mermaid usa sintaxe válida.
- Nenhum segredo nem senha nos textos.
