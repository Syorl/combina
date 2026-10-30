# Relatório f6-12-front-avaliacoes-favoritos
Branch: tarefa/f6-12-front-avaliacoes-favoritos
Status: concluído

## Feito (só `front/`, camada de imersão da f6-10 mantida)
- **Avaliar em 5 critérios** (`features/avaliacoes/form-avaliacao.tsx`): cada critério é um grupo de botões de opção (setas do teclado trocam a nota, rótulo "n de 5, Bom"), comentário, aviso de que a avaliação fica oculta até a outra parte avaliar ou 14 dias; depois de enviar aparece a `Celebracao`. Na contratação a avaliação própria ainda oculta mostra "Só você vê... aparece quando a outra parte avaliar ou em DD/MM"; a resposta do fornecedor também aparece.
- **Avaliações recebidas do fornecedor** (`/fornecedor/avaliacoes`, atalho no painel): médias por critério, distribuição, % de recomendação, selo de excelência, lista com os critérios de cada avaliação e formulário para **responder publicamente** (uma vez).
- **Loja pública:** indicadores (mesmo componente), selo de excelência na capa, critérios e resposta do fornecedor em cada avaliação.
- **Favoritos:** coração otimista com `.anim-pulso` e vibração (`CoracaoFavorito`; desfaz com aviso se a API falhar) nos cartões da busca e na capa da loja; `/organizador/favoritos` com filtro por evento, paginação e item novo no menu do organizador.
- **Comparar propostas:** no evento, marcar propostas enviadas e "Comparar selecionadas" → `/organizador/eventos/:id/comparar` com tabela lado a lado (2–4): preço (selo "menor preço"), sinal, saldo, validade, incluso/não incluso, disponibilidade na data, nota, cancelamentos em 90 dias, política; **aceitar a partir da comparação** (folha de confirmação → pré-reserva).
- **Local sem `local_rotulo`:** o cookie só guarda `local_ibge`; o nome vem de `GET /localidades/:codigoIbge` (`lib/local.ts`, 1 chamada por requisição); o cookie antigo é apagado de quem o tem.
- **Folhas e abas:** `FolhaNoCelular` (conteúdo direto no computador, folha no celular): filtros da busca ("Filtros") e "Pedir orçamento" na loja; indicador deslizante nas abas do evento (a aba ativa tem nome compartilhado de View Transition e desliza entre páginas).

## Verificação
- `front/`: lint (0 avisos) e build ok.
- Stack local com `seed:demo` (Edge headless, 390×844 e 1440×900; capturas fora do repo): organizador avalia (seta do teclado troca a nota; avaliação fica oculta) → fornecedor **não** vê a dela e o público conta 1 → fornecedor avalia → revelação simultânea (público passa a 2, média 4,8, selo, 100% recomendam) → fornecedor responde e a resposta aparece na loja; favoritar (pulso, `aria-pressed`, API total 1), aparece na página de favoritos, desfavoritar (total 0); evento com 3 propostas → comparar 3 colunas → aceitar a de menor preço → contratação pré-reservada; escolher "Salvador" grava só `sessao` e `local_ibge` (sem `local_rotulo`) e o cabeçalho mostra a cidade; filtros e "Pedir orçamento" abrem como folha no celular. Sem exceção de console.

## Desvios do pedido
- A lista de favoritos usa o `fotoUrl` que a API devolve (sem carrossel); o marcador de favorito da busca consulta `GET /favoritos` (até 50) a cada página.
- Valores da comparação chegam como número (float) da API e são só formatados, sem conta no front.
- O morph das abas do evento depende de View Transitions (Chromium 125+/Safari recente); sem suporte a troca é instantânea.

## Dúvidas
- `GET /favoritos` limita 50 por página: quem passar disso verá o coração vazio em fornecedores favoritados fora da 1ª página. Ideal: a API devolver `favorito: boolean` em `GET /fornecedores` e `/fornecedores/:id`.
- Avaliação do fornecedor sobre o organizador usa os mesmos 5 critérios (a API aceita); se o produto quiser critérios próprios, é preciso definir.
