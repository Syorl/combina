import {
  CategoriaAgora,
  EtiquetaAvaliacaoAgora,
  FonteBairro,
  ModoPedidoAgora,
  PerfilUsuario,
  Prisma,
  PrismaClient,
  StatusAprovacaoFornecedor,
  StatusPedidoAgora,
  TipoItemAgora,
} from '../generated/prisma/client';
import { normalizarNomeBusca } from '../modules/localidades/utils/localizacao.util';
import { gerarHashSenha } from '../shared/utils/senha';

const SUFIXO_AGORA = '@exemplo.com';

interface ItemDef {
  nome: string;
  descricao: string;
  preco: number;
  unidade: string;
  tempoPreparoMin: number;
  categoria: CategoriaAgora;
  estoqueDia?: number;
  tipo?: TipoItemAgora;
  horarios?: string[];
  vagasPorHorario?: number;
}

interface FornecedorDef {
  slug: string;
  email: string;
  nomeUsuario: string;
  nomeComercial: string;
  descricao: string;
  bairroNome: string;
  demo: boolean;
  raioKm: number;
  capacidade: number;
  entrega: boolean;
  retirada: boolean;
  taxaEntrega: number;
  pedidoMinimo: number;
  itens: ItemDef[];
  oferta?: {
    titulo: string;
    descricao: string;
    descontoPercentual?: number;
    precoPromocional: number;
    minimoPessoas?: number;
    duracaoHoras: number;
  };
}

export async function limparCombinaAgora(prisma: PrismaClient): Promise<void> {
  // Limpa avaliações do Agora primeiro
  await prisma.avaliacaoAgora.deleteMany({});
  // Limpa históricos de pedidos
  await prisma.historicoPedidoAgora.deleteMany({});
  // Limpa itens de pedidos
  await prisma.itemPedidoAgora.deleteMany({});
  // Limpa grupos e opções
  await prisma.participanteGrupoAgora.deleteMany({});
  await prisma.opcaoGrupoAgora.deleteMany({});
  await prisma.grupoAgora.deleteMany({});
  // Limpa chamados e respostas
  await prisma.respostaChamadoAgora.deleteMany({});
  await prisma.pedidoAgora.deleteMany({});
  await prisma.chamadoAgora.deleteMany({});
  // Limpa ofertas
  await prisma.ofertaAgora.deleteMany({});
  // Limpa itens do agora
  await prisma.itemAgora.deleteMany({});
  // Limpa disponibilidade
  await prisma.disponibilidadeAgora.deleteMany({});

  // Limpa usuários e fornecedores específicos do seed agora caso existam
  const usuariosAgora = await prisma.usuario.findMany({
    where: {
      email: {
        in: [
          `agora.pizza${SUFIXO_AGORA}`,
          `agora.adega${SUFIXO_AGORA}`,
          `agora.burger${SUFIXO_AGORA}`,
          `agora.bar${SUFIXO_AGORA}`,
          `agora.doces${SUFIXO_AGORA}`,
          `agora.churrasco${SUFIXO_AGORA}`,
          `agora.som${SUFIXO_AGORA}`,
        ],
      },
    },
    select: { id: true },
  });

  if (usuariosAgora.length > 0) {
    const ids = usuariosAgora.map((u) => u.id);
    await prisma.perfilFornecedor.deleteMany({ where: { usuarioId: { in: ids } } });
    await prisma.usuario.deleteMany({ where: { id: { in: ids } } });
  }
}

export async function popularCombinaAgora(
  prisma: PrismaClient,
  senhaPadrao = 'SenhaForteSeed123!',
): Promise<void> {
  console.log('\n--- Populando dados do Combina Agora (fornecedores, cardápios, ofertas e pedidos) ---');

  const senhaHash = await gerarHashSenha(senhaPadrao);

  // 1. Garante que os bairros reais de São Paulo existem no banco com coordenadas válidas
  const SP_IBGE = 3550308;
  const bairrosDef = [
    { nome: 'Pinheiros', lat: -23.5615, lon: -46.6908 },
    { nome: 'Itaim Bibi', lat: -23.5855, lon: -46.6802 },
    { nome: 'Vila Madalena', lat: -23.5489, lon: -46.6953 },
    { nome: 'Santa Cecília', lat: -23.5358, lon: -46.6542 },
    { nome: 'Jardins', lat: -23.5673, lon: -46.6698 },
    { nome: 'Moema', lat: -23.6033, lon: -46.6628 },
    { nome: 'Santana', lat: -23.5042, lon: -46.6265 },
  ];

  const mapaBairros = new Map<string, string>();
  for (const b of bairrosDef) {
    const bairroDb = await prisma.bairro.upsert({
      where: {
        municipioId_nomeBusca: {
          municipioId: SP_IBGE,
          nomeBusca: normalizarNomeBusca(b.nome),
        },
      },
      update: {
        latitude: new Prisma.Decimal(b.lat),
        longitude: new Prisma.Decimal(b.lon),
      },
      create: {
        municipioId: SP_IBGE,
        nome: b.nome,
        nomeBusca: normalizarNomeBusca(b.nome),
        latitude: new Prisma.Decimal(b.lat),
        longitude: new Prisma.Decimal(b.lon),
        fonte: FonteBairro.NOMINATIM,
      },
    });
    mapaBairros.set(b.nome, bairroDb.id);
  }

  // 2. Busca a organizadora principal do seed demo (marina.alves@exemplo.combina.dev) ou cria fallback isolado
  let clienteMarina =
    (await prisma.usuario.findFirst({
      where: { email: 'marina.alves@exemplo.combina.dev' },
    })) ??
    (await prisma.usuario.findFirst({
      where: { email: `marina.alves${SUFIXO_AGORA}` },
    }));
  if (!clienteMarina) {
    clienteMarina = await prisma.usuario.create({
      data: {
        nome: 'Marina Alves',
        email: `marina.alves${SUFIXO_AGORA}`,
        senhaHash,
        perfil: PerfilUsuario.ORGANIZADOR,
        telefone: '(11) 98765-4321',
      },
    });
  }

  // Hoje às 23:59:59 para abertoAte
  const hojeFimDoDia = new Date();
  hojeFimDoDia.setHours(23, 59, 59, 999);

  // 3. Definição dos 7 Fornecedores do Agora
  const definicoesFornecedores: FornecedorDef[] = [
    {
      slug: 'pizza',
      email: `agora.pizza${SUFIXO_AGORA}`,
      nomeUsuario: 'Giovanni Napolitano',
      nomeComercial: 'Fornecedor Pizzaria Napolitana Express',
      descricao: 'Pizzas artesanais italianas de fermentação natural assadas em forno à lenha.',
      bairroNome: 'Pinheiros',
      demo: true,
      raioKm: 15,
      capacidade: 10,
      entrega: true,
      retirada: true,
      taxaEntrega: 8.9,
      pedidoMinimo: 35.0,
      itens: [
        {
          nome: 'Pizza Margherita Verace',
          descricao: 'Molho de tomate San Marzano D.O.P., mozzarella di bufala e manjericão fresco.',
          preco: 58.0,
          unidade: 'pizza grande (8 fatias)',
          tempoPreparoMin: 25,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 40,
        },
        {
          nome: 'Pizza Calabresa Artesanal',
          descricao: 'Calabresa curada artesanal, cebola roxa fatiada fininha e azeitonas pretas.',
          preco: 54.0,
          unidade: 'pizza grande (8 fatias)',
          tempoPreparoMin: 25,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 50,
        },
        {
          nome: 'Pizza Quatro Queijos Nobres',
          descricao: 'Mozzarella, gorgonzola dolce, provolone curado e catupiry legítimo.',
          preco: 64.0,
          unidade: 'pizza grande (8 fatias)',
          tempoPreparoMin: 30,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 35,
        },
        {
          nome: 'Pizza Pepperoni Especial',
          descricao: 'Pepperoni importado crocante com generosa camada de mozzarella derretida.',
          preco: 66.0,
          unidade: 'pizza grande (8 fatias)',
          tempoPreparoMin: 25,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 30,
        },
        {
          nome: 'Pizza Frango Desfiado com Catupiry',
          descricao: 'Peito de frango temperado na ponta da faca e catupiry original.',
          preco: 59.0,
          unidade: 'pizza grande (8 fatias)',
          tempoPreparoMin: 30,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 35,
        },
        {
          nome: 'Pizza Doce Nutella com Morango',
          descricao: 'Base crocante coberta com puro creme de avelã Nutella e morangos frescos.',
          preco: 49.0,
          unidade: 'pizza média (6 fatias)',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 25,
        },
        {
          nome: 'Refrigerante Coca-Cola 2 Litros',
          descricao: 'Garrafa pet 2L geladinha.',
          preco: 14.0,
          unidade: 'garrafa 2L',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 100,
        },
      ],
      oferta: {
        titulo: 'Pizza Margherita Especial com 20% OFF',
        descricao: 'A clássica Margherita artesanal com molho San Marzano com 20% de desconto hoje!',
        descontoPercentual: 20,
        precoPromocional: 46.4,
        minimoPessoas: 2,
        duracaoHoras: 2,
      },
    },
    {
      slug: 'adega',
      email: `agora.adega${SUFIXO_AGORA}`,
      nomeUsuario: 'Marcelo Adega',
      nomeComercial: 'Adega & Distribuidora Gelo Cristal',
      descricao: 'Bebidas trincando de geladas, destilados premium e gelo cristalino para pronta entrega.',
      bairroNome: 'Itaim Bibi',
      demo: true,
      raioKm: 18,
      capacidade: 12,
      entrega: true,
      retirada: true,
      taxaEntrega: 9.5,
      pedidoMinimo: 30.0,
      itens: [
        {
          nome: 'Fardo Cerveja Heineken 12x350ml',
          descricao: 'Cerveja puro malte lata 350ml trincando de gelada.',
          preco: 69.9,
          unidade: 'fardo com 12 latas',
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 80,
        },
        {
          nome: 'Fardo Cerveja Corona Extra 6x330ml',
          descricao: 'Cerveja premium mexicana em garrafa long neck.',
          preco: 48.0,
          unidade: 'pack com 6 un',
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 40,
        },
        {
          nome: 'Saco de Gelo em Cubo 5kg',
          descricao: 'Gelo filtrado potável em cubos sólidos de alta durabilidade.',
          preco: 15.0,
          unidade: 'saco 5kg',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.GELO_CARVAO,
          estoqueDia: 150,
        },
        {
          nome: 'Saco de Carvão Vegetal 4kg',
          descricao: 'Carvão de eucalipto selecionado de queima limpa e duradoura.',
          preco: 22.0,
          unidade: 'saco 4kg',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.GELO_CARVAO,
          estoqueDia: 60,
        },
        {
          nome: 'Vodka Sueca Absolut Original 1L',
          descricao: 'Garrafa original 1000ml lacrada.',
          preco: 98.0,
          unidade: 'garrafa 1L',
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 25,
        },
        {
          nome: 'Gin Tanqueray London Dry 750ml',
          descricao: 'Destilado botânico premium importado.',
          preco: 119.0,
          unidade: 'garrafa 750ml',
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 20,
        },
        {
          nome: 'Refrigerante Guaraná Antarctica 2L',
          descricao: 'Garrafa pet 2L refrigerada.',
          preco: 12.0,
          unidade: 'garrafa 2L',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 90,
        },
        {
          nome: 'Copos Plásticos Descartáveis 50 un',
          descricao: 'Pacote com 50 copos reforçados 300ml.',
          preco: 10.0,
          unidade: 'pacote 50 un',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.UTILIDADES,
          estoqueDia: 50,
        },
      ],
      oferta: {
        titulo: 'Combo Fardo Heineken + Saco de Gelo 5kg',
        descricao: 'Leve 12 Heineken geladas + 1 saco de gelo 5kg por um preço promocional imperdível!',
        descontoPercentual: 15,
        precoPromocional: 72.0,
        minimoPessoas: 2,
        duracaoHoras: 3,
      },
    },
    {
      slug: 'burger',
      email: `agora.burger${SUFIXO_AGORA}`,
      nomeUsuario: 'Felipe Burger',
      nomeComercial: 'Smash & Co. Hamburgueria Artesanal',
      descricao: 'Burgers prensados na chapa ultra quente, queijo derretido e batatas crocantes.',
      bairroNome: 'Vila Madalena',
      demo: true,
      raioKm: 12,
      capacidade: 8,
      entrega: true,
      retirada: true,
      taxaEntrega: 7.9,
      pedidoMinimo: 28.0,
      itens: [
        {
          nome: 'Smash Duplo com Bacon Crocante',
          descricao: 'Dois blends prensados de 90g, queijo cheddar inglês, bacon caramelizado e maionese defumada.',
          preco: 38.0,
          unidade: 'unidade',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 60,
        },
        {
          nome: 'Cheeseburger Clássico Smash',
          descricao: 'Dois smash burgers de 80g, queijo prato derretido e molho especial da casa.',
          preco: 32.0,
          unidade: 'unidade',
          tempoPreparoMin: 15,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 70,
        },
        {
          nome: 'Burger Blue Cheese & Crispy Onions',
          descricao: 'Blend 160g suculento, creme de gorgonzola dolce e cebola crispy.',
          preco: 44.0,
          unidade: 'unidade',
          tempoPreparoMin: 25,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 40,
        },
        {
          nome: 'Porção Batata Crinkle com Cheddar e Bacon',
          descricao: 'Batatas onduladas sequinhas com molho cheddar cremoso e farofa de bacon.',
          preco: 26.0,
          unidade: 'porção 400g',
          tempoPreparoMin: 15,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 50,
        },
        {
          nome: 'Mini Coxinhas de Costela Desfiada (10 un)',
          descricao: 'Massa cremosa de mandioca e recheio de costela bovina desfiada.',
          preco: 29.0,
          unidade: 'porção 10 un',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 45,
        },
        {
          nome: 'Milkshake de Doce de Leite com Flor de Sal',
          descricao: 'Sorvete artesanal batido com doce de leite caseiro e toque de sal.',
          preco: 22.0,
          unidade: 'copo 400ml',
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 30,
        },
        {
          nome: 'Suco Natural de Laranja 500ml',
          descricao: 'Espremido na hora, gelado e sem conservantes.',
          preco: 11.0,
          unidade: 'garrafa 500ml',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 40,
        },
      ],
    },
    {
      slug: 'bar',
      email: `agora.bar${SUFIXO_AGORA}`,
      nomeUsuario: 'Tiago Boteco',
      nomeComercial: 'Boteco & Tapas Santa Cecília',
      descricao: 'Bar boêmio tradicional com chopp gelado, petiscos e reserva imediata de mesas para hoje.',
      bairroNome: 'Santa Cecília',
      demo: false,
      raioKm: 10,
      capacidade: 15,
      entrega: false,
      retirada: true,
      taxaEntrega: 0.0,
      pedidoMinimo: 0.0,
      itens: [
        {
          nome: 'Reserva Mesa Bistrô (2 pessoas)',
          descricao: 'Mesa bistrô charmosa na calçada ou salão principal para curtir drinks.',
          preco: 0.0,
          unidade: 'mesa 2 pessoas',
          tipo: TipoItemAgora.RESERVA,
          horarios: ['19:00', '20:00', '21:00', '22:00'],
          vagasPorHorario: 6,
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.RESERVA_BAR,
        },
        {
          nome: 'Reserva Mesa Salão (4 a 6 pessoas)',
          descricao: 'Mesa confortável no salão com atendimento dedicado para grupos e amigos.',
          preco: 0.0,
          unidade: 'mesa até 6 pessoas',
          tipo: TipoItemAgora.RESERVA,
          horarios: ['19:00', '20:00', '21:00', '22:00'],
          vagasPorHorario: 8,
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.RESERVA_BAR,
        },
        {
          nome: 'Reserva Lounge da Galera (até 12 pessoas)',
          descricao: 'Espaço com sofás e mesa de apoio para comemorações e resenhas.',
          preco: 100.0,
          unidade: 'espaço lounge',
          tipo: TipoItemAgora.RESERVA,
          horarios: ['19:30', '21:30'],
          vagasPorHorario: 2,
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.RESERVA_BAR,
        },
        {
          nome: 'Porção de Pasteis Mistos (6 un)',
          descricao: '2 de carne seca com queijo, 2 de queijo canastra e 2 de palmito pupunha.',
          preco: 36.0,
          unidade: 'porção 6 un',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 40,
        },
        {
          nome: 'Bolinhos de Feijoada com Couve e Bacon (8 un)',
          descricao: 'Tradicionais bolinhos de feijão preto recheados com couve e lardo.',
          preco: 39.0,
          unidade: 'porção 8 un',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 30,
        },
        {
          nome: 'Chope Brahma Claro Tirado na Hora 300ml',
          descricao: 'Colarinho cremoso tirado na serpentina.',
          preco: 12.0,
          unidade: 'caldereta 300ml',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.BEBIDA,
          estoqueDia: 200,
        },
      ],
    },
    {
      slug: 'doces',
      email: `agora.doces${SUFIXO_AGORA}`,
      nomeUsuario: 'Camila Confeiteira',
      nomeComercial: 'Doce Encanto Confeitaria Fina',
      descricao: 'Bolos prontos para comemorações de última hora, docinhos finos e sobremesas.',
      bairroNome: 'Jardins',
      demo: false,
      raioKm: 14,
      capacidade: 6,
      entrega: true,
      retirada: true,
      taxaEntrega: 10.0,
      pedidoMinimo: 40.0,
      itens: [
        {
          nome: 'Bolo Aniversário Vulcão de Brigadeiro Belga 1.2kg',
          descricao: 'Pão de ló fofinho com cobertura farta e cremosa de brigadeiro 54% cacau.',
          preco: 88.0,
          unidade: 'bolo inteiro (~10 fatias)',
          tempoPreparoMin: 35,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 15,
        },
        {
          nome: 'Bolo Red Velvet com Frutas Vermelhas 1.5kg',
          descricao: 'Massa aveludada vermelha, recheio de cream cheese frosting e morangos frescos.',
          preco: 120.0,
          unidade: 'bolo inteiro (~12 fatias)',
          tempoPreparoMin: 40,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 10,
        },
        {
          nome: 'Cento de Docinhos Clássicos para Festa',
          descricao: '50 brigadeiros tradicionais e 50 beijinhos de coco fresco enrolados.',
          preco: 140.0,
          unidade: 'cento (100 un)',
          tempoPreparoMin: 45,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 8,
        },
        {
          nome: 'Caixa com 12 Brigadeiros Gourmet Variados',
          descricao: 'Pistache, caramelo flor de sal, ninho com nutella e belga intenso.',
          preco: 46.0,
          unidade: 'caixa 12 un',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 20,
        },
        {
          nome: 'Torta Holandesa Cremosa Inteira',
          descricao: 'Base de biscoitos calypso, creme suave de baunilha e ganache meio amargo.',
          preco: 79.0,
          unidade: 'torta (~8 fatias)',
          tempoPreparoMin: 30,
          categoria: CategoriaAgora.DOCES_BOLO,
          estoqueDia: 12,
        },
        {
          nome: 'Torta Salgada de Frango Cremoso com Palmito 1kg',
          descricao: 'Massa podre amanteigada que desmancha na boca com recheio bem temperado.',
          preco: 75.0,
          unidade: 'torta inteira',
          tempoPreparoMin: 35,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 15,
        },
      ],
    },
    {
      slug: 'churrasco',
      email: `agora.churrasco${SUFIXO_AGORA}`,
      nomeUsuario: 'Rodrigo Açougue',
      nomeComercial: 'Boutique das Carnes Prime Steak',
      descricao: 'Cortes nobres resfriados, carnes temperadas e insumos completos para churrasco rápido.',
      bairroNome: 'Moema',
      demo: false,
      raioKm: 16,
      capacidade: 8,
      entrega: true,
      retirada: true,
      taxaEntrega: 12.0,
      pedidoMinimo: 60.0,
      itens: [
        {
          nome: 'Picanha Prime Angus Resfriada 1kg',
          descricao: 'Peça nobre com capa de gordura uniforme, maciez e sabor inigualável.',
          preco: 129.0,
          unidade: 'peça ~1kg',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 25,
        },
        {
          nome: 'Bife de Ancho Angus Marmorizado 800g',
          descricao: 'Dois bifes altos de ancho prontos para a grelha.',
          preco: 98.0,
          unidade: 'porção 800g',
          tempoPreparoMin: 15,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 20,
        },
        {
          nome: 'Fraldinha Temperada na Mostarda Dijon 1kg',
          descricao: 'Fraldinha macia marinada em chimichurri e mostarda em grãos.',
          preco: 79.0,
          unidade: 'peça ~1kg',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 20,
        },
        {
          nome: 'Linguiça de Pernil com Ervas Finas 600g',
          descricao: 'Linguiça artesanal de pernil 100% suína com tempero fresco suave.',
          preco: 32.0,
          unidade: 'pacote 600g',
          tempoPreparoMin: 15,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 35,
        },
        {
          nome: 'Pão de Alho Especial Recheado com Queijo (400g)',
          descricao: 'Crocante por fora com recheio cremoso e generoso de alho e mozzarella.',
          preco: 18.0,
          unidade: 'pacote com 5 un',
          tempoPreparoMin: 10,
          categoria: CategoriaAgora.COMIDA,
          estoqueDia: 40,
        },
        {
          nome: 'Saco de Carvão Vegetal Selecionado 5kg',
          descricao: 'Carvão de acácia com alta densidade e longa duração de brasa.',
          preco: 25.0,
          unidade: 'saco 5kg',
          tempoPreparoMin: 5,
          categoria: CategoriaAgora.GELO_CARVAO,
          estoqueDia: 50,
        },
      ],
    },
    {
      slug: 'som',
      email: `agora.som${SUFIXO_AGORA}`,
      nomeUsuario: 'Lucas Áudio',
      nomeComercial: 'Impacto Som & Iluminação para Eventos',
      descricao: 'Locação expressa com entrega e montagem ágil de caixas ativas, microfones e iluminação.',
      bairroNome: 'Santana',
      demo: false,
      raioKm: 25,
      capacidade: 5,
      entrega: true,
      retirada: true,
      taxaEntrega: 25.0,
      pedidoMinimo: 80.0,
      itens: [
        {
          nome: 'Kit Caixa de Som Ativa JBL Bluetooth 800W + Pedestal',
          descricao: 'Caixa de alta potência com conexão bluetooth, entrada auxiliar e tripé de sustentação.',
          preco: 160.0,
          unidade: 'diária / turno',
          tempoPreparoMin: 45,
          categoria: CategoriaAgora.SOM_LUZ,
          estoqueDia: 8,
        },
        {
          nome: 'Par de Microfones Sem Fio UHF Profissionais',
          descricao: 'Dois microfones sem fio com base receptora e cabos balanceados inclusos.',
          preco: 70.0,
          unidade: 'kit com 2 un',
          tempoPreparoMin: 30,
          categoria: CategoriaAgora.SOM_LUZ,
          estoqueDia: 10,
        },
        {
          nome: 'Kit Iluminação Laser + Canhões LED RGB',
          descricao: '4 refletores LED multicoloridos automáticos que acompanham a batida do som.',
          preco: 110.0,
          unidade: 'kit iluminação',
          tempoPreparoMin: 40,
          categoria: CategoriaAgora.SOM_LUZ,
          estoqueDia: 6,
        },
        {
          nome: 'Máquina de Fumaça 900W com Controle e Líquido',
          descricao: 'Efeito especial de fumaça densa com 1 litro de fluido aromatizado incluído.',
          preco: 85.0,
          unidade: 'unidade',
          tempoPreparoMin: 30,
          categoria: CategoriaAgora.SOM_LUZ,
          estoqueDia: 5,
        },
        {
          nome: 'Caixa de Som Portátil Bateria 12h (100W RMS)',
          descricao: 'Caixa leve e potente a bateria para uso externo ou locais sem tomada.',
          preco: 95.0,
          unidade: 'unidade',
          tempoPreparoMin: 25,
          categoria: CategoriaAgora.SOM_LUZ,
          estoqueDia: 8,
        },
      ],
    },
  ];

  for (const def of definicoesFornecedores) {
    const bairroId = mapaBairros.get(def.bairroNome);

    // 3.1 Cria ou busca usuário fornecedor
    let usuario = await prisma.usuario.findFirst({
      where: { email: def.email },
    });
    if (!usuario) {
      usuario = await prisma.usuario.create({
        data: {
          nome: def.nomeUsuario,
          email: def.email,
          senhaHash,
          perfil: PerfilUsuario.FORNECEDOR,
          telefone: '(11) 97123-4567',
        },
      });
    }

    // 3.2 Cria ou atualiza PerfilFornecedor
    let perfil = await prisma.perfilFornecedor.findUnique({
      where: { usuarioId: usuario.id },
    });
    if (!perfil) {
      perfil = await prisma.perfilFornecedor.create({
        data: {
          usuarioId: usuario.id,
          nomeComercial: def.nomeComercial,
          descricao: def.descricao,
          municipioId: SP_IBGE,
          cidade: 'São Paulo',
          uf: 'SP',
          bairroId: bairroId ?? null,
          raioAtendimentoKm: def.raioKm,
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          aprovadoEm: new Date(Date.now() - 30 * 24 * 3600 * 1000),
          demo: def.demo,
        },
      });
    } else {
      perfil = await prisma.perfilFornecedor.update({
        where: { id: perfil.id },
        data: {
          nomeComercial: def.nomeComercial,
          descricao: def.descricao,
          bairroId: bairroId ?? null,
          raioAtendimentoKm: def.raioKm,
          demo: def.demo,
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
      });
    }

    // 3.3 Cria DisponibilidadeAgora aberta até 23h59
    await prisma.disponibilidadeAgora.upsert({
      where: { perfilFornecedorId: perfil.id },
      update: {
        aberto: true,
        abertoAte: hojeFimDoDia,
        raioKm: def.raioKm,
        capacidadePedidosSimultaneos: def.capacidade,
        entrega: def.entrega,
        retirada: def.retirada,
        taxaEntrega: new Prisma.Decimal(def.taxaEntrega),
        pedidoMinimo: new Prisma.Decimal(def.pedidoMinimo),
      },
      create: {
        perfilFornecedorId: perfil.id,
        aberto: true,
        abertoAte: hojeFimDoDia,
        raioKm: def.raioKm,
        capacidadePedidosSimultaneos: def.capacidade,
        entrega: def.entrega,
        retirada: def.retirada,
        taxaEntrega: new Prisma.Decimal(def.taxaEntrega),
        pedidoMinimo: new Prisma.Decimal(def.pedidoMinimo),
      },
    });

    // 3.4 Cria Itens do Agora
    const itensCriados = [];
    for (const itemDef of def.itens) {
      const item = await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: perfil.id,
          nome: itemDef.nome,
          descricao: itemDef.descricao,
          preco: new Prisma.Decimal(itemDef.preco),
          unidade: itemDef.unidade,
          tempoPreparoMin: itemDef.tempoPreparoMin,
          categoria: itemDef.categoria,
          tipo: itemDef.tipo ?? TipoItemAgora.PRODUTO,
          horarios: itemDef.horarios ?? [],
          vagasPorHorario: itemDef.vagasPorHorario ?? null,
          estoqueDia: itemDef.estoqueDia ?? null,
          ativo: true,
        },
      });
      itensCriados.push(item);
    }

    // 3.5 Cria Oferta Relâmpago (se definida)
    if (def.oferta) {
      const itemVinculado = itensCriados[0];
      const validaAte = new Date(Date.now() + def.oferta.duracaoHoras * 3600 * 1000);
      await prisma.ofertaAgora.create({
        data: {
          perfilFornecedorId: perfil.id,
          itemAgoraId: itemVinculado.id,
          titulo: def.oferta.titulo,
          descricao: def.oferta.descricao,
          precoPromocional: new Prisma.Decimal(def.oferta.precoPromocional),
          descontoPercentual: def.oferta.descontoPercentual,
          minimoPessoas: def.oferta.minimoPessoas,
          validaAte,
          ativa: true,
        },
      });
    }

    // 3.6 Histórico de pedidos concluídos e avaliados para os selos aparecerem
    // Para fornecedores rápidos (ex: pizza e adega), cria pedidos concluídos com aceite veloz
    const qtdPedidos = def.slug === 'pizza' || def.slug === 'adega' ? 12 : 5;
    for (let p = 1; p <= qtdPedidos; p++) {
      const dataCriacao = new Date(Date.now() - (p * 4 + 1) * 3600 * 1000); // Horas atrás
      const dataAceite = new Date(dataCriacao.getTime() + 2 * 60 * 1000); // Aceito em 2 min (mediana < 5 min!)
      const dataConclusao = new Date(dataAceite.getTime() + 25 * 60 * 1000);

      const itemEscolhido = itensCriados[p % itensCriados.length];
      const precoUnit = Number(itemEscolhido.preco);
      const subtotal = precoUnit * 2;
      const total = subtotal + def.taxaEntrega;

      const pedidoConcluido = await prisma.pedidoAgora.create({
        data: {
          clienteId: clienteMarina.id,
          perfilFornecedorId: perfil.id,
          modo: def.entrega ? ModoPedidoAgora.ENTREGA : ModoPedidoAgora.RETIRADA,
          status: StatusPedidoAgora.CONCLUIDO,
          endereco: 'Rua Bela Cintra, 1200 - Consolação, São Paulo - SP',
          bairroId: bairroId ?? null,
          municipioId: SP_IBGE,
          horarioDesejado: 'agora',
          numeroPessoas: 4,
          observacao: 'Caprichar no ponto por favor!',
          subtotal: new Prisma.Decimal(subtotal),
          taxaEntrega: new Prisma.Decimal(def.taxaEntrega),
          total: new Prisma.Decimal(total),
          criadoEm: dataCriacao,
          itens: {
            create: {
              itemAgoraId: itemEscolhido.id,
              nome: itemEscolhido.nome,
              quantidade: 2,
              precoUnitario: itemEscolhido.preco,
              subtotal: new Prisma.Decimal(subtotal),
            },
          },
          historico: {
            createMany: {
              data: [
                {
                  statusAnterior: null,
                  statusNovo: StatusPedidoAgora.AGUARDANDO,
                  autorDescricao: 'CLIENTE',
                  criadoEm: dataCriacao,
                },
                {
                  statusAnterior: StatusPedidoAgora.AGUARDANDO,
                  statusNovo: StatusPedidoAgora.ACEITO,
                  autorDescricao: 'FORNECEDOR',
                  criadoEm: dataAceite,
                },
                {
                  statusAnterior: StatusPedidoAgora.ACEITO,
                  statusNovo: StatusPedidoAgora.CONCLUIDO,
                  autorDescricao: 'FORNECEDOR',
                  criadoEm: dataConclusao,
                },
              ],
            },
          },
        },
      });

      // Notas variadas por fornecedor para demonstração realista (mantendo super fornecedores >= 4.8)
      const notaParaFornecedor =
        def.slug === 'pizza'
          ? p === 4
            ? 4
            : 5
          : def.slug === 'adega'
            ? p === 3 || p === 9
              ? 4
              : 5
            : def.slug === 'burger'
              ? p % 2 === 0
                ? 4
                : 5
              : def.slug === 'bar'
                ? p <= 2
                  ? 4
                  : 5
                : p === 1 || p === 3
                  ? 4
                  : 5;

      const etiquetasFornecedorPool: EtiquetaAvaliacaoAgora[][] = [
        [EtiquetaAvaliacaoAgora.PONTUAL, EtiquetaAvaliacaoAgora.QUENTINHA, EtiquetaAvaliacaoAgora.ATENDIMENTO_TOP],
        [EtiquetaAvaliacaoAgora.PONTUAL, EtiquetaAvaliacaoAgora.BEM_EMBALADO, EtiquetaAvaliacaoAgora.CAPRICHADO],
        [EtiquetaAvaliacaoAgora.GELADA, EtiquetaAvaliacaoAgora.ATENDIMENTO_TOP, EtiquetaAvaliacaoAgora.PONTUAL],
      ];

      // Avaliação do cliente para o fornecedor
      await prisma.avaliacaoAgora.create({
        data: {
          pedidoId: pedidoConcluido.id,
          autorId: clienteMarina.id,
          autorPapel: PerfilUsuario.ORGANIZADOR,
          nota: notaParaFornecedor,
          etiquetas: etiquetasFornecedorPool[p % etiquetasFornecedorPool.length],
          comentario:
            notaParaFornecedor === 5
              ? 'Excelente atendimento, super rápido e muito bem preparado! Recomendo.'
              : 'Muito bom, entrega dentro do previsto e tudo bem organizado.',
          revelada: true,
          reveladaEm: dataConclusao,
          criadoEm: dataConclusao,
        },
      });

      // Nota variada do fornecedor para a Marina (maioria 5 e algumas 4 → ~4,8, mantendo ORGANIZADOR_CONFIAVEL)
      const notaParaMarina = p % 5 === 0 ? 4 : 5;
      const etiquetasClientePool: EtiquetaAvaliacaoAgora[][] = [
        [EtiquetaAvaliacaoAgora.EDUCADO, EtiquetaAvaliacaoAgora.PAGOU_CERTINHO, EtiquetaAvaliacaoAgora.ENDERECO_CERTO],
        [EtiquetaAvaliacaoAgora.EDUCADO, EtiquetaAvaliacaoAgora.PONTUAL_NA_RETIRADA, EtiquetaAvaliacaoAgora.PAGOU_CERTINHO],
      ];

      await prisma.avaliacaoAgora.create({
        data: {
          pedidoId: pedidoConcluido.id,
          autorId: usuario.id,
          autorPapel: PerfilUsuario.FORNECEDOR,
          nota: notaParaMarina,
          etiquetas: etiquetasClientePool[p % etiquetasClientePool.length],
          comentario: 'Cliente exemplar, comunicação direta e educada.',
          revelada: true,
          reveladaEm: dataConclusao,
          criadoEm: dataConclusao,
        },
      });
    }

    // Cria também pedidos concluídos para Carlos Mendonça (se existir) para reputação variada (~4,5)
    const clienteCarlos =
      (await prisma.usuario.findUnique({
        where: { email: 'carlos.mendonca@exemplo.combina.dev' },
      })) ??
      (await prisma.usuario.findUnique({
        where: { email: `carlos.mendonca${SUFIXO_AGORA}` },
      }));
    if (clienteCarlos && (def.slug === 'pizza' || def.slug === 'adega')) {
      const itemCarlos = itensCriados[0];
      const subtotalCarlos = Number(itemCarlos.preco) * 2;
      const totalCarlos = subtotalCarlos + def.taxaEntrega;
      const dtCriacao = new Date(Date.now() - 3 * 3600 * 1000);
      const dtConclusao = new Date(Date.now() - 2 * 3600 * 1000);

      const pedidoCarlos = await prisma.pedidoAgora.create({
        data: {
          clienteId: clienteCarlos.id,
          perfilFornecedorId: perfil.id,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.CONCLUIDO,
          endereco: 'Av. Paulista, 1842 - Bela Vista, São Paulo - SP',
          bairroId: bairroId ?? null,
          municipioId: SP_IBGE,
          horarioDesejado: 'agora',
          numeroPessoas: 6,
          subtotal: new Prisma.Decimal(subtotalCarlos),
          taxaEntrega: new Prisma.Decimal(def.taxaEntrega),
          total: new Prisma.Decimal(totalCarlos),
          criadoEm: dtCriacao,
          itens: {
            create: {
              itemAgoraId: itemCarlos.id,
              nome: itemCarlos.nome,
              quantidade: 2,
              precoUnitario: itemCarlos.preco,
              subtotal: new Prisma.Decimal(subtotalCarlos),
            },
          },
          historico: {
            createMany: {
              data: [
                { statusAnterior: null, statusNovo: StatusPedidoAgora.AGUARDANDO, autorDescricao: 'CLIENTE', criadoEm: dtCriacao },
                { statusAnterior: StatusPedidoAgora.AGUARDANDO, statusNovo: StatusPedidoAgora.CONCLUIDO, autorDescricao: 'FORNECEDOR', criadoEm: dtConclusao },
              ],
            },
          },
        },
      });

      const notaCarlos = def.slug === 'pizza' ? 4 : 5;
      await prisma.avaliacaoAgora.create({
        data: {
          pedidoId: pedidoCarlos.id,
          autorId: usuario.id,
          autorPapel: PerfilUsuario.FORNECEDOR,
          nota: notaCarlos,
          etiquetas: [EtiquetaAvaliacaoAgora.PAGOU_CERTINHO, EtiquetaAvaliacaoAgora.ENDERECO_CERTO],
          comentario: 'Pedido tranquilo, endereço certinho.',
          revelada: true,
          reveladaEm: dtConclusao,
          criadoEm: dtConclusao,
        },
      });
    }
  }

  console.log('✓ 7 Fornecedores do Combina Agora configurados com sucesso.');
  console.log('  - 3 fornecedores com demo=true (Pizzaria, Adega e Hamburgueria)');
  console.log('  - 2 ofertas relâmpago ativas criadas');
  console.log('  - Disponibilidades abertas até as 23h59');
  console.log('  - Histórico de pedidos e avaliações gerados para os selos de confiança.');
}
