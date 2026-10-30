# Tarefa f6-07 — App instalável (PWA) e estados offline

Executor: Sonnet

Branch: `tarefa/f6-07-pwa`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-07-pwa-relatorio.md`.
Regras: `docs/design/combina/funcionalidades-novas.md`, seções de PWA e estados da interface (e "Respostas do usuário").
Telas: `InstalarApp.dc.html`, `Estados.dc.html`, `WebEstados.dc.html`. **Só `front/`** e, se preciso, `infra/nginx`.

## Escopo
- `manifest.webmanifest` (nome Combina, cores do tema, ícones gerados a partir do logo em SVG: 192, 512 e maskable),
  meta tags de tema/iOS.
- Service worker próprio e pequeno (sem biblioteca pesada): cache só de arquivos estáticos versionados (`/_next/static`,
  fontes, ícones) e de uma página offline; **nunca** cachear respostas autenticadas, Server Actions, `/bff/*`,
  `/api/*`, `/socket.io/*` nem HTML de páginas logadas. Atualização com aviso "nova versão disponível".
- Tela/folha "Instalar o app" como no design (Android/desktop via `beforeinstallprompt`; iOS com instruções de
  "Adicionar à Tela de Início"), dispensável e lembrada por cookie/`localStorage` (só a preferência).
- Estado offline: faixa "Você está sem conexão" e bloqueio amigável de ações que precisam da rede (enviar formulário,
  pagar, mandar mensagem); leitura do que já está na tela continua.
- Notificações push ficam **fora** desta tarefa (exigem API e chaves VAPID); registre o que seria preciso no relatório.
- nginx: `Service-Worker-Allowed`/cache correto para `/sw.js` (sem cache longo) e manifest.

## Verificação
`front/`: build e lint. Stack de produção local (HTTPS autoassinado): Lighthouse/DevTools mostra o app instalável,
service worker ativo, página offline funcionando com a rede desligada, e nenhuma rota autenticada no cache
(liste o conteúdo do cache no relatório).
