# Roteiro do vídeo de apresentação do Combina (~6 min)

Antes de gravar:
- Stack no ar: `docker compose up -d` e, para dados de exemplo frescos,
  `docker compose exec -T -e NODE_ENV=development api npm run seed:demo`.
- Contas de exemplo (senha = `SEED_SENHA` do `api/.env`): organizadora `marina.alves@exemplo.combina.dev`,
  fornecedor `fornecedor001@exemplo.combina.dev`, admin `admin@exemplo.combina.dev`.
- Dois navegadores lado a lado (ou um normal + um anônimo) para mostrar o chat em tempo real.
- Grave em 1280 px; para as cenas de celular, use o modo dispositivo do navegador (375 px).
- Teste uma vez o modo escuro antes (menu da conta → Aparência).

## 1. Abertura (0:00–0:40) — visitante
- Página inicial pública: a mão segurando o celular com o app trocando de tela (busca → proposta → conversa →
  "Combinou."), a página em quadros (rolar devagar), as cenas de festa/casamento/corporativo,
  a história que rola mostrando o celular trocando de tela, e os números vivos.
- Fala: "O Combina conecta quem organiza um evento com fornecedores perto de você, do orçamento ao dia da festa."

## 2. Encontrar fornecedores (0:40–1:40) — organizadora
- Clicar em Entrar → **popup** de acesso com o fundo desfocado; entrar como a organizadora.
- Início: card "Próximo passo", contagem "Faltam N dias", carrossel "Perto de você" (setas).
- Popup de localização: cidade + **bairro** ("No seu bairro"); busca com mapa, filtro por data (some quem está
  ocupado), preço "a partir de".
- Loja do fornecedor: capa com paralaxe, pacotes, calendário de datas livres, selos Verificado/Responde rápido.

## 3. Orçamento, comparação e contrato (1:40–3:00)
- "Pedir orçamento deste pacote".
- Trocar para o navegador do fornecedor: pedido chegou (notificação), enviar proposta.
- Voltar para a organizadora: **comparador de propostas** lado a lado → aceitar.
- Pagar o **sinal** (simulado, Pix) → contrato em PDF, aceite eletrônico dos dois → celebração.

## 4. Conversas em tempo real (3:00–3:40)
- Aba **Conversas**: mensagem de um lado aparece no outro na hora, selo de não lidas, arquivar arrastando (celular).

## 5. Lado do fornecedor (3:40–4:40)
- Painel com **métricas** (gráficos, comparação com o período anterior, metas do selo).
- **Agenda** (bloquear um dia com motivo; contratação aparece sozinha) e **pacotes** (reordenar arrastando).
- Onboarding do fornecedor (logo/capa, primeiro pacote).

## 6. Conta, segurança e acabamento (4:40–5:30)
- Modo escuro, dispositivos conectados (encerrar sessão de outro aparelho), notificações push, "Convide e ganhe R$ 50".
- Termos e Privacidade (LGPD), exportar dados.
- Celular: barra com 5 abas, popups que fecham arrastando, puxar para atualizar.

## 7. Admin e bastidores (5:30–6:00)
- Admin: métricas da plataforma, fila de moderação, verificar fornecedor.
- Bastidores (opcional): CI no GitHub verde, testes de ponta a ponta, arquitetura (Next.js + NestJS + PostgreSQL +
  Docker), desenvolvido com agentes orquestrados.
- Encerramento: "Combina — seu evento, combinado."
