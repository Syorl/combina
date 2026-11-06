# Tarefa f8-06 — Front: link da galera, divisão da conta e happy hour da empresa

Executor: Antigravity (depois da f8-01)

Branch: `tarefa/f8-06-front-agora-galera` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f8-06-front-agora-galera-relatorio.md`. **Só `front/`.**
Especificação e contrato: `docs/combina-agora.md`.

- Faça `git merge` de `tarefa/f8-02-api-agora-grupo`, e das outras branches f8 que já tiverem relatório, para testar de ponta a ponta.
- Coloque os tipos num arquivo próprio: `types/agora-grupo.ts`.

**Criar o grupo (organizador):**
- a partir do pedido ou do chamado, ou com 2 a 4 opções de fornecedor;
- prazo da votação;
- "é happy hour da empresa": nome da empresa e limite por pessoa.

**Compartilhar:**
- botão pela Web Share API, com fallback para copiar o link;
- mensagem pronta para WhatsApp, com `https://wa.me/?text=`.

**Página pública do convite** `/agora/convite/[codigo]` (sem login):
- entrar com um apelido;
- votar: cartões das opções com nota, distância e preço;
- "vou / talvez / não vou" e preferência;
- resultado ao vivo (socket), com contagem regressiva;
- o token do participante fica em cookie **httpOnly** definido pelo BFF, nunca em `localStorage`;
- página leve e rápida, com metadados Open Graph bonitos para o link no WhatsApp.

**Painel do grupo (organizador):**
- votos e confirmados;
- quantidades sugeridas pela calculadora;
- **divisão da conta**: por igual ou manual, marcando quem já acertou;
- **resumo para reembolso** imprimível (CSS de impressão, "Salvar PDF").

**Visual:** o do Combina, celular primeiro, sem controles nativos.

**Verificação:** build e lint. Teste e2e em 375 e 1280 px: o organizador cria o grupo, dois convidados entram em contextos separados, votam e confirmam, e o organizador vê tudo ao vivo e divide a conta.
