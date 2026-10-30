# Relatório f6-07-pwa
Branch: tarefa/f6-07-pwa
Status: concluído

## Feito (só `front/`)
- **Manifesto** (`src/app/manifest.ts` → `/manifest.webmanifest`): Combina, `display: standalone`, tema `#D9381E`, fundo `#FFFFFF`, ícones 192, 512 e maskable 512. Os PNGs (e o `apple-touch-icon` 180) foram gerados do logo SVG por `front/scripts/gerar-icones.cjs` (usa o `sharp` da API; os PNGs ficam versionados em `public/icones/`). Meta tags de tema e iOS (`appleWebApp`, `apple-touch-icon`) no layout raiz.
- **Service worker próprio** (`public/sw.js`, ~60 linhas, sem biblioteca). Guarda **só** `/_next/static/*`, `/icones/*` e `/offline.html` (cache `combina-estaticos-v1`). Navegação vai sempre à rede e, se falhar, mostra `/offline.html` (página estática com marca, "Você está sem conexão" e "Tentar de novo"). Não intercepta POST (Server Actions), `/bff`, `/api`, `/auth`, `/socket.io`, `/arquivos` nem requisições de outra origem. Não há `skipWaiting` automático.
- **Atualização:** `components/pwa/service-worker.tsx` registra o SW só em produção e, havendo versão nova esperando, mostra "Nova versão disponível" com botão **Atualizar** (manda `SKIP_WAITING` e recarrega uma vez no `controllerchange`). Para publicar nova versão do SW basta trocar `VERSAO` em `sw.js`.
- **Instalar o app** (`components/pwa/instalar-app.tsx`): folha "Instale o Combina / Abre em tela cheia, como um app" com abas Android e iPhone. Android/desktop usa `beforeinstallprompt` (botão **Instalar**); iPhone mostra os 3 passos (Compartilhar → Adicionar à Tela de Início → Adicionar). Aparece 4 s após o evento, `role=dialog`, Esc fecha, não aparece se já instalado (standalone). **Agora não** guarda só a data em `localStorage` (`combina:instalar-app`) e silencia por 30 dias.
- **Offline** (`components/pwa/rede.tsx`): faixa fixa no topo "Você está sem conexão. Mostrando o que foi salvo." (ícone `wifiOff`; empurra a página e o cabeçalho sticky por CSS). Enquanto offline, **qualquer envio de formulário** (login, proposta, aceite, pagamento, chat, upload...) é interrompido em captura, antes do React, com o aviso "Precisa de internet. Volta a funcionar quando a conexão voltar."; botões de envio ficam esmaecidos. Buscas (`method=get`/`role=search`) e `data-offline-ok` passam. O conteúdo já na tela continua legível. Aceitar proposta e pagar não precisam de lista própria: são todos Server Actions via formulário.
- **Estados:** `components/ui/estados.tsx` (`ErroComTentar`: fundo #FDECEA, "Tentar de novo" de 48 px, troca para a mensagem de offline sem rede), usado em `app/error.tsx`. Carregando (`Carregando`) e vazio (`Vazio`) já existiam.
- **Cabeçalhos** em `next.config.ts` (passam pelo nginx): `/sw.js` `no-cache, no-store, must-revalidate` + `Service-Worker-Allowed: /` + `application/javascript`; `/offline.html` `no-cache`; manifesto `max-age=3600, must-revalidate`; ícones `max-age=86400`. **nginx não mudou**: sw e manifesto são da mesma origem e a CSP (`default-src 'self'`) já cobre `worker-src` e `manifest-src`.

## Verificação
- `front/`: lint (0 avisos) e build ok.
- **Stack de produção local** (nginx, HTTPS autoassinado) com Edge headless via CDP:
  - manifesto servido, `<link rel=manifest>` presente; `Page.getInstallabilityErrors` = **[] (instalável)** (o certificado autoassinado só passa como "origem segura" com a flag `--unsafely-treat-insecure-origin-as-secure`; em HTTPS real não precisa);
  - SW `activated`, escopo `/`, página controlada pelo SW; cabeçalhos de `/sw.js` conforme acima;
  - **offline de verdade** (nginx parado + `offline` emulado): faixa aparece; `/painel` e `/auth/login` abrem a página `/offline.html`; envio do login é bloqueado com o aviso e **não chega ao handler do formulário**.
- **Conteúdo do cache `combina-estaticos-v1`** (nenhuma rota autenticada, nenhum HTML de página, nenhuma resposta de API):
  `/offline.html`, `/icones/icone-192.png`, `/icones/icone-512.png`, 9 a 10 arquivos `/_next/static/chunks/*.js|css` e a fonte `/_next/static/media/PlusJakartaSans_latin-s.*.woff2`.
  Observação: a listagem foi feita numa sessão sem login; a garantia para páginas logadas vem do código (navegação nunca é guardada; só `/_next/static` e `/icones` entram no cache).
- Não rodei o Lighthouse em si (só o verificador de instalabilidade do DevTools).

## Limitações
- Bloqueio offline cobre formulários; ações por botão sem formulário (ex.: "Usar minha localização", abrir mapa) dependem de rede e falham com a mensagem normal.
- O chat (socket) não envia offline (bloqueado); não há fila de reenvio.
- O iOS não foi testado em aparelho (só o fluxo de instruções é exibido por detecção de user agent).

## Push (fora do escopo; o que seria preciso)
1. API: `POST /notificacoes/push-token` guardando a assinatura Web Push (endpoint + chaves) por usuário (tabela nova, `DELETE` ao sair/ expirar), com autorização por dono.
2. Chaves VAPID (gerar uma vez; pública exposta ao front, privada só em segredo do servidor) e biblioteca `web-push` (ou FCM).
3. Disparo nas transições críticas já notificadas (proposta, aceite, cancelamento, mensagem) reaproveitando o serviço de notificações; remover assinaturas que respondem 404/410.
4. Front: pedir permissão só após clique, `pushManager.subscribe`, enviar a assinatura pelo BFF; `push` e `notificationclick` no `sw.js` (hoje sem eles); texto da notificação sem dado sensível.

## Dúvidas
- Vale um botão fixo "Instalar app" no menu da conta, para quem dispensou a folha?
