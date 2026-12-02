# Placar da entrega: quinta, 03/12, às 12h

Atualizado pelo coordenador a cada merge. ✅ significa que está na `main`; 🔄 em andamento; ⏳ na fila; ✂️ cortado.

## Funcionalidades

| # | Item | Quem | Estado |
|---|---|---|---|
| f10-06 | Onboarding, "salvo há…", fim dos jargões | Argon | ✅ |
| f9-10 | Demo em 1 clique e modo apresentação | Antigravity2 | ✅ |
| f9-11 | Recomendações e cartões de compartilhar | Neon-3 (Antigravity3) | ✅ (com correção de IDOR do coordenador) |
| f9-13 | PWA offline e "não perturbe" | Opus2 | ✅ |
| f9-14 | Moodboard e Combina Combo | OpusDesign | ✅ |
| f10-04 | Voltar, migalhas, saídas de emergência | Opus3 | ✅ |
| f9-15 | Revisão de segurança da leva e bug dos favoritos | Sonnet | ✅ (nova passada no fim, sobre tudo junto) |
| f11-01 | Reputação nos dois sentidos, sempre visível (Uber/iFood) | Neon-1 (Antigravity) | ✅ |
| f11-02 | Preparo do deploy: Firebase App Hosting + Cloud Run + Postgres + Storage | Neon-2 (Argon) | ✅ só referência: o Blaze pede cartão, e a regra é custo zero |
| f11-03 | Redesign das telas de cliente e fornecedor (visual próprio) | a definir | ✅ fases A, B (cliente), C (fornecedor) e D (público/auth/admin) |
| f11-07 | Deploy grátis 24/7 sem cartão: Vercel + Render + Neon + Supabase Storage + UptimeRobot | Neon-4 (Antigravity2) | ✅ (roteiro em docs/deploy-gratis.md; keep-alive em /vivo) |
| f11-08 | Ajustes finais: API do Link da Galera e roteiro do vídeo | Neon-1 / Claude | ✅ |
| f11-10 | Verificação final da API (integração completa) | Neon-1 | ✅ 521/521 |
| f11-11 | Vídeo de apresentação (Remotion, 2min15) | Claude | ✅ video/out/combina-apresentacao.mp4 (fora do git) |
| f11-12 | README e docs/entrega.md | Neon-2 | ✅ |
| f11-09 | Verificação final e2e | Claude (OpusDesign) | ✅ 41/43 na rodada completa (parada por memória); as 2 falhas foram corrigidas e passam |
| f11-04 | Deploy de verdade e smoke test em produção | Antigravity do usuário, seguindo `docs/deploy-gratis.md` | ✅ no ar: site https://combina-liart.vercel.app · API https://combina-api.onrender.com |
| f11-06 | Passada de segurança final (código da f11) | Neon-2 (Argon) | ✅ (1 alta, 7 médias corrigidas) |
| f11-05 | Estabilizar testes (a: datas fixas, b: admin Agora, c: e2e do redesign) | Neon-1 / Neon-2 / Claude | ✅ a, b e c (+ IDOR da divisão do grupo corrigido) |
| f9-05 | Polimento final: acessibilidade, Lighthouse | — | ✅ (axe 0 sérias; Lighthouse 99–100) |
| vídeo | Vídeo de apresentação no Remotion | — | ⏳ depois do redesign; se faltar tempo, gravação de tela |
| N2, N9 | Comparador com votação e calendário de demanda | — | ✂️ cortados pelo prazo |

## Feito pelo coordenador

- **Next 16.4.6:** a versão 16.4.3 tinha uma falha de segurança e o build passou a ser bloqueado.
- **`ws` (socket.io-client):** alerta alto ainda pendente. Corrigir com `overrides`.

## Ordem

1. **Hoje à noite / madrugada (01–02/12):**
   - fechar as 5 branches retomadas mais a f11-01 e a f11-02;
   - juntar uma por uma, com build e testes.
2. **Quarta de manhã (02/12):**
   - redesign (f11-03), com a base visual (tokens e casca) primeiro e as telas depois, em paralelo por área;
   - deploy de teste no Firebase.
3. **Quarta à tarde e à noite:**
   - revisão de segurança final (f9-15 refeita sobre a `main`);
   - polimento (f9-05);
   - deploy final e seed da demo.
4. **Quinta até 12h:** vídeo e folga para imprevistos.
