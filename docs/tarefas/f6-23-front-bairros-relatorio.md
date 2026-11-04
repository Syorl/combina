# Relatório f6-23
Branch: tarefa/f6-23-front-bairros
Status: concluído

## Feito
- CEP com máscara (preenche cidade e bairro por `GET /localidades/cep/:cep`; o logradouro é descartado no servidor do front e nunca enviado nem guardado) + bairro com sugestões → `features/localizacao/campo-local.tsx`, `campo-bairro.tsx`, `actions.ts` (`buscarCep`, `buscarBairros`, `escolherLocal`). Usado na loja do fornecedor, no formulário de evento (criar/editar) e na etapa "Onde" do assistente de evento.
- Local do organizador com cidade + bairro: o popup de localização pede o bairro (opcional) depois da cidade; "usar minha localização" guarda o bairro mais próximo que a API sugere (sem guardar a coordenada); cookie `local_bairro` (`id|nome`) → `lib/local.ts`, `escolher-local.tsx`.
- Busca: `bairroId` no filtro, texto "Bairro, Cidade, UF" no topo, mapa com um marcador por bairro (centro do bairro), cartões e loja com "Bairro, Cidade/UF" → `app/organizador/marketplace/**`, `cartao-fornecedor.tsx`.
- Estados de carregando, erro e CEP não encontrado (`role="alert"`), tudo por teclado (bairro usa `datalist` nativo); claro e escuro.
- `api/Dockerfile`: `fontconfig` e `ttf-dejavu` só no estágio final (+10,6 MB de fontes).
- Silenciar conversa: confirmado que o botão abre no estado real (`silenciada` de `/mensagens`) e alterna (silenciar → recarregar mantém → reativar).

## Verificação
- build e lint do front: ok. API não alterada (só Dockerfile).
- Imagem da API construída e `seed:demo` rodado dentro dela com `NODE_ENV=development`: sem erro de Fontconfig.
- Navegador (375 e 1280 px, claro e escuro): loja do fornecedor (CEP 40010-000 preenche Salvador/Comércio; CEP inexistente mostra erro), popup de local com bairro, marketplace com "Barra, Salvador, BA", formulário de evento, silenciar conversa.

## Desvios do pedido
- "Bairro do evento como ponto de partida da busca": o evento guarda o bairro, mas não criei o atalho evento → busca (a busca usa o local escolhido pelo organizador).
- O bairro por nome é criado pela API na primeira vez que é usado (POST protegido por login), em vez de o front enviar `bairroId`.

## Dúvidas
- nenhuma
