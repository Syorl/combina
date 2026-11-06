# Tarefa f9-01 — Lista de convidados, convite digital com RSVP e check-in por QR

Executor: Opus2

Branch: `tarefa/f9-01-convidados-rsvp-checkin` (a partir da `main`; independente das f8 — onde houver integração com o Agora/calculadora, faça `git merge` da branch f8 correspondente quando ela tiver relatório)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-01-convidados-rsvp-checkin-relatorio.md`.
API e front na mesma branch (`api/` e `front/`).

Para os eventos normais (não o Agora), o organizador ganha a gestão dos convidados.

**Lista de convidados**
- Cada convidado tem nome, contato opcional (e-mail ou telefone, visível **só** ao organizador e à equipe), grupo ("família", "amigos", "trabalho"), acompanhantes permitidos e restrição alimentar.
- Importação colando texto (um por linha) ou CSV simples.
- Contadores: convidados, confirmados, pendentes e recusados.

**Convite digital**
- Página pública bonita `/convite/[codigo]`, com Open Graph para o WhatsApp: nome do evento, data, horário, bairro e mensagem do organizador. Endereço completo só depois de confirmar.
- Cada convidado tem um link próprio com token aleatório guardado como hash.
- Na página, o convidado pode:
  - responder "vou / não vou / talvez";
  - informar quantos acompanhantes leva (até o limite);
  - informar restrição alimentar;
  - adicionar ao calendário (.ics).
- Lembrete por e-mail para quem tem e-mail, usando os modelos HTML da f7-30.

**Check-in no dia**
- Cada convidado confirmado recebe um QR com o link do convite + token.
- A equipe do evento abre "Check-in" no celular e lê o QR com a câmera (BarcodeDetector quando houver; senão, busca por nome).
- A lista ao vivo mostra quem chegou.
- O check-in só funciona no dia do evento e só para o organizador e a equipe.

**Integração**
- O número de confirmados alimenta o orçamento e a calculadora (sugestão de quantidades).
- A lista de restrições alimentares pode ser enviada ao buffet contratado, com um clique, pelo chat.

**Segurança**
- IDOR em tudo, tokens longos guardados com hash, throttle nas rotas públicas.
- Sem dados pessoais na página pública.
- O CSV importado é tratado como texto: validar e limitar a 1000 linhas.

**Verificação**
- API: build, test e test:integration.
- Front: build e lint.
- E2E: o organizador cria a lista, um convidado confirma pelo link e a equipe faz o check-in pela busca, em 375 e 1280 px.
