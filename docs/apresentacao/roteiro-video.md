# Roteiro do vídeo de apresentação do Combina (~6 min)

Atualizado na f11-08b para o app de agora: redesign "Convite de festa", reputação nos dois sentidos (f11-01),
Combina Agora + Link da Galera, combos e deploy grátis. Cada cena tem uma gravação automática correspondente
em `e2e/capturas/roteiro-video.spec.ts` (ver "Capturas automáticas" no fim).

## Antes de gravar
- Stack no ar com dados de exemplo frescos: `cd e2e && npm run stack:subir` (sobe a stack da worktree com a carga
  de exemplo e o modo demo do Agora, em que as lojas `demo` aceitam e avançam o pedido sozinhas).
  Alternativa sem terminal: abrir `/demo` → **Montar cenário** → **Entrar como organizador / fornecedor / admin**.
- Contas de exemplo (senha = `SEED_SENHA` do `api/.env`; na stack do e2e, a de `e2e/.estado/env.json`):
  organizadora `marina.alves@exemplo.combina.dev`, fornecedor `fornecedor001@exemplo.combina.dev`,
  admin `admin@exemplo.combina.dev`.
- Dois navegadores lado a lado (um normal + um anônimo) para as cenas com duas pessoas (orçamento, conversas,
  Link da Galera).
- Grave em 1280×720; as cenas de celular em 390×844 (modo dispositivo do navegador).
- No celular a navegação é a **barra inferior** (Início, **Agora** no centro, Busca, Pedidos, Perfil);
  no computador é o **trilho lateral** recolhível, com **Agora** em destaque logo abaixo de Início.

## 1. Abertura (0:00–0:30) — visitante
- Página inicial pública em quadros: título "Seu evento inteiro, combinado em um só lugar.", rolar devagar
  pelas cenas de festa, casamento e corporativo.
- Mostrar os botões **Criar conta e começar** e **Já tenho conta**.
- Fala: "O Combina junta tudo do seu evento em um lugar só: achar fornecedor, comparar, contratar e, quando a
  vontade é pra já, pedir pelo Agora."

## 2. Entrar e o novo Início (0:30–1:10) — organizadora
- **Já tenho conta** → entrar como a Marina.
- Topo: logo, bairro ("Local: …"), busca no centro (**Buscar fornecedor, evento ou contratação**, também Ctrl+K),
  sino, sacola e o avatar com o **selo de nota** da própria Marina (ex.: ★ 4,9).
- Trilho lateral: Início, **Agora**, Eventos, Pedidos, Conversas. Recolher e expandir o trilho.
- Celular: a mesma tela com a barra inferior e o botão **Agora** elevado no meio.
- Fala: "Igual aos apps de corrida, aqui todo mundo tem nota: o cliente também."

## 3. Encontrar fornecedor e pedir orçamento (1:10–2:00)
- Busca → loja do fornecedor: capa, pacotes, calendário de datas livres, selos Verificado / Responde rápido e a
  nota do fornecedor.
- **Pedir orçamento** → preencher → **Enviar pedido de orçamento**.
- Combos: abrir um combo de lojas parceiras (buffet + decoração + foto num pacote só) → **Pedir orçamento do combo**.

## 4. O fornecedor responde e vê a nota do cliente (2:00–2:40) — fornecedor
- Trocar para o navegador do fornecedor: menu **Agora** → solicitações. Cada pedido mostra o **selo de nota do
  cliente** (ou "Novo" para quem ainda não foi avaliado), na lista e no detalhe.
- **Enviar proposta**.
- Fala: "O fornecedor sabe com quem está falando antes de aceitar."

## 5. Comparar, contratar e conversar (2:40–3:20) — organizadora
- Pedidos → comparador de propostas lado a lado → **Aceitar** → **Confirmar: aceitar proposta**.
- **Pagar sinal** (simulado) → contrato com aceite dos dois.
- **Conversas**: mensagem de um lado aparece no outro na hora; selo de não lidas no trilho/barra.

## 6. Combina Agora (3:20–4:20) — organizadora
- Botão **Agora** (trilho ou barra) → "Pra agora.".
- Em **O que você quer agora?** digitar "pizza e cerveja pra 8, aqui em casa, em 1 hora" → **Montar** →
  "Entendi assim. Confere?" com categoria e pessoas preenchidas.
- Combo pronto **Resenha em casa** → "Quanto pedir?" (calculadora).
- Abertos perto: alternar **Radar** e **Lista** → abrir uma loja → "Cardápio de hoje".
- **Adicionar** → observação "sem cebola" → **Adicionar • R$ …** → **Revisar e pedir** → **Fazer pedido**.
- Acompanhamento ao vivo: aguardando → aceito → … → "Pedido concluído".
- Cartão **Avalie [nome da loja]**: estrelas grandes + etiquetas de 1 toque ("Pontual") → **Enviar avaliação**
  → "E os itens?".
- Fala: "Do 'tô com vontade' ao pedido em segundos, e a avaliação leva 10."

## 7. Link da Galera (4:20–5:00) — organizadora + convidados
- Agora → **Criar Link da Galera**: título "Resenha do time", marcar duas opções de loja, opcional "happy hour da
  empresa" → **Criar link da galera**.
- Copiar o link. No navegador anônimo (convidado): "Quem é você na galera?" → apelido → **Entrar e votar** →
  **Votar** → **Vou!**.
- De volta à organizadora: **Calculadora de Quantidades** e **Divisão da Conta** (marcar quem já acertou →
  **Salvar divisão da conta**); com happy hour, o resumo para reembolso.

## 8. Reputação nos dois sentidos (5:00–5:30)
- Organizadora: contratação concluída → cartão **Avalie [fornecedor]** ("Sua avaliação fica oculta até a outra
  parte avaliar ou por 14 dias").
- Fornecedor: no Agora, pedido concluído → **Avalie este cliente em 10 segundos.**
- Menu da conta (selo com a nota e o total de avaliações) → **Minha reputação**: nota grande,
  "Distribuição de estrelas", "O que mais elogiam em você", "Como melhorar sua reputação".

## 9. Fornecedor, admin e bastidores (5:30–6:00)
- Fornecedor, rápido: Início com "Seu negócio", **Serviços → Combos** ("Junte forças com outras lojas",
  **Montar um combo**) e a fila do Agora.
- Admin: métricas da plataforma e fila de moderação.
- Bastidores: no ar de graça (front no Firebase App Hosting, banco Neon no plano grátis, custo zero),
  testes de ponta a ponta no CI, Next.js + NestJS + PostgreSQL, desenvolvido com agentes orquestrados.
- Encerramento: "Combina — seu evento, combinado."

## Capturas automáticas
`e2e/capturas/roteiro-video.spec.ts` grava cada cena em vídeo, sem abrir janela (headless), em 1280×720 e
390×844. Os arquivos vão para `docs/apresentacao/capturas/<cena>-<tamanho>.webm` (fora do git) e servem de
material bruto para a edição (Remotion) ou de referência para a gravação narrada.

```bash
cd e2e
npm run stack:subir        # precisa de ~3 GB de memória livre
npx playwright test -c capturas/playwright.config.ts --workers=1
npm run stack:descer
```
Uma cena só: acrescente `-g "06"` (o número da cena) ao comando.
