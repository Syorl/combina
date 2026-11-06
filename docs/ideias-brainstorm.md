# Brainstorm — ideias e refatorações de usabilidade (2026-11-05)

Prioridade: **A** = vale fazer antes da apresentação · **B** = bom ter · **C** = futuro.

## 1. Usabilidade: refatorações no que já existe

| # | Ideia | Por quê | Prio |
|---|-------|---------|------|
| U1 | **Auditoria de usabilidade por tela.** Um worker percorre todas as rotas (cliente, fornecedor, admin) em 375 e 1280 px, tira prints e aplica uma heurística de Nielsen. Entrega uma lista ordenada de problemas → vira as tarefas U-* | Achar o que irrita antes da banca | A |
| U2 | **Navegação inferior no celular** (Início · Agora · Eventos · Conversas · Conta), com contador de não lidas | Hoje o menu é estilo site; no celular, o polegar alcança a barra de baixo | A |
| U3 | **Home do organizador orientada a "próximo passo"**: um cartão grande com a ação mais importante do momento ("Pague o sinal até 18h", "3 propostas novas para comparar"), em vez de listas | Menos pensar, mais fazer | A |
| U4 | **Onboarding em 3 telas por perfil + dados de exemplo opcionais** ("explorar com um evento de exemplo") | Primeiro uso sem tela vazia | A |
| U5 | **Botão "voltar" e migalhas consistentes**, e as rotas `@modal` sempre fecham com Esc e com o gesto de voltar do celular | Hoje há telas que prendem | A |
| U6 | **Formulários longos em passos** com salvamento automático (já há rascunho) e um indicador "salvo há 2 s" | Confiança | B |
| U7 | **Desfazer em vez de confirmar**: ações reversíveis (arquivar, remover favorito, pausar item) com toast "Desfeito?" por 5 s | Menos diálogos | B |
| U8 | **Textos do app revisados** (verbos claros, sem jargão: "solicitação" → "pedido de orçamento"?) | Clareza | B |
| U9 | **Estados vazios ilustrados com uma ação**, em todas as listas | Sem becos sem saída | A (f9-05) |
| U10 | **Modo uma mão / toque**: alvos ≥ 44 px, ações principais embaixo | Celular | B |

## 2. Funcionalidades novas

| # | Ideia | Prio |
|---|-------|------|
| N1 | **Linha do tempo do evento no dia ("Modo Dia D")**: tela de controle com horários, fornecedores chegando (check-in do fornecedor com um toque), contatos rápidos e checklist | A |
| N2 | **Comparador lado a lado melhorado**: destaca diferenças, dá um "melhor custo-benefício" e envia a escolha à equipe para votar (reaproveita a votação da galera) | B |
| N3 | **Moodboard do evento**: o organizador junta fotos do portfólio dos fornecedores e envia como referência na solicitação | B |
| N4 | **Pacotes combinados ("Combina Combo")**: 2–3 fornecedores parceiros oferecem um pacote juntos (buffet + bebidas + som) com desconto | B |
| N5 | **Lista de presentes / vaquinha simbólica** para aniversários (sem pagamento real, só o controle) | C |
| N6 | **Clima no dia do evento** (previsão para eventos ao ar livre, com alerta e plano B) — exige uma API externa; avaliar | C |
| N7 | **Recomendações "quem contratou X também contratou Y"** (por categoria/bairro, sem IA externa) | B |
| N8 | **Fornecedor: respostas rápidas salvas** no chat e **modelo de proposta** reaproveitável | A |
| N9 | **Fornecedor: calendário de demanda** ("sábados de dezembro com muita procura no seu bairro") | B |
| N10 | **Compartilhar evento/loja como cartão bonito** (imagem Open Graph gerada no app) | B |
| N11 | **Notificações agrupadas e "não perturbe"** por horário | B |
| N12 | **PWA offline**: ver o pedido/evento e o contrato sem internet (cache do service worker) | B |

## 3. Para a apresentação (efeito na banca)

- **Roteiro de demo em 1 clique** (`/demo`, só fora de produção): gera o cenário (organizador, fornecedores Agora em modo demo, um evento com propostas) e mostra um painel lateral com "próximo passo da demo".
- **Modo apresentação**: cursor e toques destacados, notificações em tamanho grande, sem atrasos de animação longos.
- **Métricas ao vivo na tela do admin** durante a demo (pedidos chegando ao vivo, mapa de calor piscando).

## Sugestão de ordem

1. U1 (auditoria) → gera as tarefas U-*.
2. U2 + U3 + U5 (navegação e home): "Refatoração de navegação".
3. N1 Modo Dia D + N8 respostas rápidas.
4. Demo em 1 clique + modo apresentação.
5. O resto conforme o tempo.
