# Relatório f4-02-chat-tempo-real
Branch: tarefa/f4-02-chat-tempo-real
Status: concluído

## Feito
- Migration `20261030120000_chat_mensagens_tickets`: `mensagens` (índice solicitacao_id+criado_em), `tickets_socket` (só hash), enum `MENSAGEM_RECEBIDA`. No `schema.prisma`: modelos no fim do arquivo + 3 linhas de relação (Solicitacao, Usuario) e o valor do enum.
- API `api/src/modules/chat/`: HTTP `GET/POST /solicitacoes/:id/mensagens` (cursor `antes`, mais antigas primeiro na página), `POST .../mensagens/lidas`, `POST /chat/ticket`; gateway socket.io (`conversa:entrar|sair`, `mensagem:enviar`, `conversa:lidas`; servidor emite `mensagem:nova` e `mensagem:lidas`).
- Regras: só organizador do evento e fornecedor destinatário (404 no HTTP; ack genérico no socket); escrita bloqueada com evento CANCELADO (409; leitura segue); texto 1–2000, guardado como veio e renderizado como texto puro; 20 envios/min por usuário (429); notificação `MENSAGEM_RECEBIDA` só se o outro lado não estiver conectado na conversa e no máximo uma não lida por conversa (novo `NotificacoesService.temNaoLida`).
- Contratações: `proposta.solicitacaoId` na projeção, para abrir a conversa a partir da contratação.
- Front: painel de conversa (`front/src/features/chat/`) nas páginas de solicitação e de contratação, dos dois lados: histórico, envio (Enter), tempo real, reconexão automática com ticket novo e recarga do que faltou, "Nova", "Enviada/Lida", carregar anteriores, `role="log"` com `aria-live="polite"`, fallback por HTTP.
- `infra/nginx/chat-socket.conf.example` e README.

## Escolha: socket.io
Reconexão automática, salas e ack nativos; integração oficial com Nest (`@nestjs/platform-socket.io`). `ws` puro exigiria reimplementar salas, reconexão e ack. Custo: dependência maior (`socket.io`, `socket.io-client`), aceitável aqui.

## Autenticação do socket
1. Server Action `obterTicketChat` chama `POST /chat/ticket` com o JWT (cookie httpOnly, lado do servidor).
2. A API gera 32 bytes aleatórios, guarda SHA-256, validade 60 s, ligado ao usuário; devolve o ticket em claro uma única vez.
3. O navegador conecta com `auth.ticket`; o middleware do socket consome o ticket de forma atômica (`updateMany` com `usadoEm = null` e `expiraEm > agora`). Reutilizado, expirado, inventado ou sem ticket → "Não autorizado". Cada reconexão pede um ticket novo.
4. Origem: adapter `ChatIoAdapter` aceita só `FRONT_URL` (CORS + `allowRequest`); pacotes limitados a 16 KB. Nada de `NEXT_PUBLIC_`.
- Atrás do proxy de produção: um domínio, `/socket.io/` para a API com `Upgrade/Connection` e `proxy_read_timeout` longo (exemplo em `infra/nginx/`); `SOCKET_URL_PUBLICA` vazio e `FRONT_URL` da API = domínio público.
- No compose atual: a porta 4000 da API já é publicada; o front precisa de `SOCKET_URL_PUBLICA` (já no `front/.env.example`). Sem proxy, `FRONT_URL` deve ser exatamente a origem do navegador.

## Verificação
- api: build ok; `npm test` 116 passando; `test:integration` 80 passando (20 novos em `chat.spec.ts`: ticket expirado/reutilizado/inventado/de outro usuário/origem errada, hash no banco, terceiros 404 em HTTP e sem acesso na sala, cursor, validação, flood, evento cancelado, tempo real por socket e por HTTP, leitura, notificações)
- front: build e lint ok; compose: `database`, `api`, `front` healthy
- Dois contextos de navegador (organizador e fornecedor, Playwright): mensagens nos dois sentidos chegam sem recarregar, "Lida" aparece para quem enviou, `<b>` aparece como texto, `document.cookie` vazio e sem storage, reconexão automática depois de a rede cair.

## Desvios do pedido
- Testes com override local não commitado (portas 3001/4001/5434, sub-rede 172.29.88.0/24, `FRONT_URL`/`SOCKET_URL_PUBLICA` em `host.docker.internal`, `COOKIE_SEGURO=false`).
- Durante o trabalho `front/src` foi apagado do disco por algo fora dos meus comandos (só os arquivos novos sobraram); restaurei com `git checkout HEAD -- front/src`, reapliquei minhas mudanças e conferi build/lint. Nada foi perdido nos commits.

## Dúvidas
- Presença e limite de envio são em memória (por instância da API). Com mais de uma instância, trocar por adaptador/contador compartilhado (ex.: Redis) e sticky sessions no proxy.
- O limite de login (5/min) atrapalha testes automatizados de navegador; sugiro uma variável para relaxar só em teste.
- Mensagens não têm exclusão/edição nem retenção; decidir política se necessário.
