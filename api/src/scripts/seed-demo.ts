import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  CategoriaServico,
  FonteBairro,
  ModoPagamento,
  OrigemBloqueioAgenda,
  PapelAvaliacao,
  PapelCancelamento,
  PerfilUsuario,
  PrismaClient,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusPagamento,
  StatusProposta,
  StatusSolicitacao,
  StatusTarefa,
  StatusVerificacao,
  TipoNotificacao,
  TipoPagamento,
} from '../generated/prisma/client';
import { VERSAO_TERMOS_ATUAL } from '../config/termos.config';
import { formatarCnpj } from '../shared/utils/cnpj.util';
import { gerarHashSenha } from '../shared/utils/senha';
import { normalizarNomeBusca } from '../modules/localidades/utils/localizacao.util';
import { apagarFotosPerfil, apagarMarcas, gerarFotoPerfilDemo, gerarMarcaDemo } from './imagens-demo';

function calcularCnpjValido(base12: string): string {
  let soma = 0;
  let pos = 5;
  for (let i = 0; i < 12; i++) {
    soma += Number(base12[i]) * pos--;
    if (pos < 2) pos = 9;
  }
  const d1 = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  const base13 = base12 + d1;
  soma = 0;
  pos = 6;
  for (let i = 0; i < 13; i++) {
    soma += Number(base13[i]) * pos--;
    if (pos < 2) pos = 9;
  }
  const d2 = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  return formatarCnpj(base13 + d2);
}

const SUFIXO_EMAIL = '@exemplo.combina.dev';

interface CidadeAlvo {
  codigoIbge: number;
  nome: string;
  uf: string;
  bairros: string[];
}

const CIDADES_ALVO: CidadeAlvo[] = [
  // Salvador e região metropolitana
  { codigoIbge: 2927408, nome: 'Salvador', uf: 'BA', bairros: ['Barra', 'Rio Vermelho', 'Pituba', 'Ondina', 'Graça', 'Itapuã'] },
  { codigoIbge: 2919207, nome: 'Lauro de Freitas', uf: 'BA', bairros: ['Vilas do Atlântico', 'Buraquinho', 'Ipitanga'] },
  { codigoIbge: 2905701, nome: 'Camaçari', uf: 'BA', bairros: ['Guarajuba', 'Arembepe', 'Centro'] },
  { codigoIbge: 2930709, nome: 'Simões Filho', uf: 'BA', bairros: ['Centro', 'Cia I'] },

  // São Paulo e região metropolitana / Campinas
  { codigoIbge: 3550308, nome: 'São Paulo', uf: 'SP', bairros: ['Jardins', 'Pinheiros', 'Itaim Bibi', 'Moema', 'Vila Madalena', 'Santana'] },
  { codigoIbge: 3547809, nome: 'Santo André', uf: 'SP', bairros: ['Jardim', 'Campestre', 'Bairro das Figueiras'] },
  { codigoIbge: 3548708, nome: 'São Bernardo do Campo', uf: 'SP', bairros: ['Rudge Ramos', 'Nova Petrópolis'] },
  { codigoIbge: 3534401, nome: 'Osasco', uf: 'SP', bairros: ['Campesina', 'Bela Vista', 'Vila Yara'] },
  { codigoIbge: 3518800, nome: 'Guarulhos', uf: 'SP', bairros: ['Maia', 'Bosque Maia', 'Gopouva'] },
  { codigoIbge: 3509502, nome: 'Campinas', uf: 'SP', bairros: ['Cambuí', 'Taquaral', 'Barão Geraldo'] },

  // Rio de Janeiro e região metropolitana
  { codigoIbge: 3304557, nome: 'Rio de Janeiro', uf: 'RJ', bairros: ['Copacabana', 'Ipanema', 'Leblon', 'Barra da Tijuca', 'Botafogo', 'Tijuca'] },
  { codigoIbge: 3303302, nome: 'Niterói', uf: 'RJ', bairros: ['Icaraí', 'Ingá', 'São Francisco'] },
  { codigoIbge: 3301702, nome: 'Duque de Caxias', uf: 'RJ', bairros: ['25 de Agosto', 'Centro'] },
  { codigoIbge: 3304904, nome: 'São Gonçalo', uf: 'RJ', bairros: ['Zé Garoto', 'Alcântara'] },

  // Belo Horizonte e região metropolitana
  { codigoIbge: 3106200, nome: 'Belo Horizonte', uf: 'MG', bairros: ['Savassi', 'Lourdes', 'Funcionários', 'Belvedere', 'Mangabeiras'] },
  { codigoIbge: 3118601, nome: 'Contagem', uf: 'MG', bairros: ['Eldorado', 'Riacho'] },
  { codigoIbge: 3106705, nome: 'Betim', uf: 'MG', bairros: ['Ingá', 'Brasiléia'] },
  { codigoIbge: 3144805, nome: 'Nova Lima', uf: 'MG', bairros: ['Vila da Serra', 'Vale dos Cristais'] },

  // Recife e região metropolitana
  { codigoIbge: 2611606, nome: 'Recife', uf: 'PE', bairros: ['Boa Viagem', 'Graças', 'Espinheiro', 'Casa Forte', 'Pina'] },
  { codigoIbge: 2609600, nome: 'Olinda', uf: 'PE', bairros: ['Bairro Novo', 'Casa Caiada'] },
  { codigoIbge: 2607901, nome: 'Jaboatão dos Guararapes', uf: 'PE', bairros: ['Piedade', 'Candeias'] },
  { codigoIbge: 2610707, nome: 'Paulista', uf: 'PE', bairros: ['Janga', 'Maranguape'] },
];

const NOMES_FORNECEDORES_PREFIXOS = [
  'Atelier', 'Espaço', 'Estúdio', 'Buffet', 'Harmonia', 'Sabor & Arte', 'Doce Encanto',
  'Luz & Foco', 'Alquimia', 'Celebrar', 'Toque Real', 'Bossa Nova', 'Flor de Sal',
  'Casa Verbena', 'Aroma & Sabor', 'Sonho Dourado', 'Vibração Sonora', 'Lente Viva',
  'Mestre Cuca', 'Palácio Imperial', 'Quinta da Colina', 'Ilustre Recepções', 'Ritmo Quente',
  'La Table Festas', 'Cenário Perfeito', 'Melodia Nobre', 'Degustar Gastronomia', 'Voo Livre Produções',
  'Alquimia Drinks', 'Churrasco & Cia', 'Vinho & Prosa', 'Aconchego Cerimonial', 'Pura Festa',
];

const NOMES_FORNECEDORES_SUFIXOS = [
  'Eventos', 'Produções', 'Decorações', 'Gastronomia', 'Cerimonial', 'Fotografia', 'Buffet',
  'Acústico', 'Catering', 'Design Floral', 'Recepções', 'Coquetéis', 'Som & Luz', 'Vídeo Maker',
  'Confeitaria Artesanal', 'Festas Exclusivas', 'Sonorização', 'Bar & Coqueteleira', 'Bolo & Doces',
];

const CATEGORIAS_LISTA: CategoriaServico[] = [
  CategoriaServico.BUFFET,
  CategoriaServico.BEBIDAS,
  CategoriaServico.DECORACAO,
  CategoriaServico.FOTOGRAFIA,
  CategoriaServico.VIDEO,
  CategoriaServico.MUSICA,
  CategoriaServico.ESPACO,
  CategoriaServico.CERIMONIAL,
  CategoriaServico.OUTROS,
];

export async function executarSeedDemo(databaseUrl?: string): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Carga de demonstração recusada: NODE_ENV está configurado como production.');
  }

  const senhaSeed = process.env.SEED_SENHA;
  if (!senhaSeed || senhaSeed.length < 12) {
    throw new Error('SEED_SENHA obrigatória (mínimo 12 caracteres). Defina SEED_SENHA no ambiente.');
  }

  const url = databaseUrl || process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL não configurada.');
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    console.log('Iniciando carga de dados de exemplo (Combina Demo)...');

    // 1. Limpeza idempotente dos dados anteriores criados pelo seed:demo
    const usuariosDemo = await prisma.usuario.findMany({
      where: { email: { endsWith: SUFIXO_EMAIL } },
      select: { id: true, fotoUrl: true },
    });
    const demoUserIds = usuariosDemo.map((u) => u.id);
    await apagarFotosPerfil(usuariosDemo.map((u) => u.fotoUrl));

    if (demoUserIds.length > 0) {
      console.log(`Limpando ${demoUserIds.length} contas de exemplo anteriores...`);

      const eventosDemo = await prisma.evento.findMany({
        where: { organizadorId: { in: demoUserIds } },
        select: { id: true },
      });
      const eventoIds = eventosDemo.map((e) => e.id);

      const fornecedoresDemo = await prisma.perfilFornecedor.findMany({
        where: { usuarioId: { in: demoUserIds } },
        select: { id: true, logoUrl: true, capaUrl: true },
      });
      await apagarMarcas(fornecedoresDemo.flatMap((f) => [f.logoUrl, f.capaUrl]));
      const fornecedorIds = fornecedoresDemo.map((f) => f.id);

      await prisma.avaliacao.deleteMany({
        where: {
          OR: [
            { contratacao: { eventoId: { in: eventoIds } } },
            { contratacao: { perfilFornecedorId: { in: fornecedorIds } } },
          ],
        },
      });

      await prisma.pagamento.deleteMany({
        where: { contratacao: { eventoId: { in: eventoIds } } },
      });

      await prisma.contratacao.deleteMany({
        where: {
          OR: [
            { eventoId: { in: eventoIds } },
            { perfilFornecedorId: { in: fornecedorIds } },
          ],
        },
      });

      await prisma.proposta.deleteMany({
        where: {
          OR: [
            { solicitacao: { eventoId: { in: eventoIds } } },
            { solicitacao: { perfilFornecedorId: { in: fornecedorIds } } },
          ],
        },
      });

      await prisma.mensagem.deleteMany({
        where: {
          OR: [
            { autorId: { in: demoUserIds } },
            { solicitacao: { eventoId: { in: eventoIds } } },
          ],
        },
      });

      await prisma.solicitacao.deleteMany({
        where: {
          OR: [
            { eventoId: { in: eventoIds } },
            { perfilFornecedorId: { in: fornecedorIds } },
          ],
        },
      });

      await prisma.servico.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });

      await prisma.bloqueioAgenda.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });

      await prisma.pacote.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });

      await prisma.perfilFornecedor.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });

      await prisma.evento.deleteMany({
        where: { id: { in: eventoIds } },
      });

      await prisma.usuario.deleteMany({
        where: { id: { in: demoUserIds } },
      });
    }

    const senhaHash = await gerarHashSenha(senhaSeed);

    // 2. Criação do Administrador
    const adminUser = await prisma.usuario.create({
      data: {
        nome: 'Admin Combina',
        email: `admin${SUFIXO_EMAIL}`,
        senhaHash,
        perfil: PerfilUsuario.ADMIN,
        aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        aceiteTermosEm: new Date(),
      },
    });

    // 3. Criação dos 3 Organizadores
    const marina = await prisma.usuario.create({
      data: {
        nome: 'Marina Alves',
        email: `marina.alves${SUFIXO_EMAIL}`,
        fotoUrl: await gerarFotoPerfilDemo('Marina Alves', 0),
        senhaHash,
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        aceiteTermosEm: new Date(),
      },
    });

    const carlos = await prisma.usuario.create({
      data: {
        nome: 'Carlos Mendonça',
        email: `carlos.mendonca${SUFIXO_EMAIL}`,
        fotoUrl: await gerarFotoPerfilDemo('Carlos Mendonça', 1),
        senhaHash,
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        aceiteTermosEm: new Date(),
      },
    });

    const juliana = await prisma.usuario.create({
      data: {
        nome: 'Juliana Costa',
        email: `juliana.costa${SUFIXO_EMAIL}`,
        senhaHash,
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        aceiteTermosEm: new Date(),
      },
    });

    // 4. Criação dos ~100 Fornecedores Fictícios (102 no total: 95 aprovados, 5 pendentes, 2 suspensos)
    const codigosCidades = CIDADES_ALVO.map((c) => c.codigoIbge);
    const municipiosDb = await prisma.municipio.findMany({
      where: { codigoIbge: { in: codigosCidades } },
    });
    const mapaMunicipios = new Map(municipiosDb.map((m) => [m.codigoIbge, m]));

    const perfisFornecedorCriados = [];
    const TOTAL_FORNECEDORES = 102;

    for (let i = 1; i <= TOTAL_FORNECEDORES; i++) {
      const padNum = String(i).padStart(3, '0');
      const emailFornecedor = `fornecedor${padNum}${SUFIXO_EMAIL}`;
      const prefixo = NOMES_FORNECEDORES_PREFIXOS[i % NOMES_FORNECEDORES_PREFIXOS.length];
      const sufixo = NOMES_FORNECEDORES_SUFIXOS[(i * 3) % NOMES_FORNECEDORES_SUFIXOS.length];
      const nomeComercial = `${prefixo} ${sufixo} ${i > 30 ? i : ''}`.trim();

      const usuarioFornecedor = await prisma.usuario.create({
        data: {
          nome: `Representante ${nomeComercial}`,
          email: emailFornecedor,
          senhaHash,
          perfil: PerfilUsuario.FORNECEDOR,
          bloqueadoEm: i === 101 ? new Date() : null, // 1 suspenso com bloqueio de conta
          aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
          aceiteTermosEm: new Date(),
        },
      });

      const cidadeAlvo = CIDADES_ALVO[i % CIDADES_ALVO.length];
      const nomeBairro = cidadeAlvo.bairros[i % cidadeAlvo.bairros.length];
      const munDb = mapaMunicipios.get(cidadeAlvo.codigoIbge);

      const bairroObj = await prisma.bairro.upsert({
        where: {
          municipioId_nomeBusca: {
            municipioId: cidadeAlvo.codigoIbge,
            nomeBusca: normalizarNomeBusca(nomeBairro),
          },
        },
        update: {},
        create: {
          municipioId: cidadeAlvo.codigoIbge,
          nome: nomeBairro,
          nomeBusca: normalizarNomeBusca(nomeBairro),
          latitude: munDb ? munDb.latitude : 0,
          longitude: munDb ? munDb.longitude : 0,
          fonte: FonteBairro.CIDADE,
        },
      });

      let statusAprovacao: StatusAprovacaoFornecedor = StatusAprovacaoFornecedor.APROVADO;
      let motivoStatus: string | null = null;
      let aprovadoEm: Date | null = new Date();

      if (i >= 96 && i <= 100) {
        statusAprovacao = StatusAprovacaoFornecedor.PENDENTE;
        aprovadoEm = null;
      } else if (i >= 101) {
        statusAprovacao = StatusAprovacaoFornecedor.SUSPENSO;
        motivoStatus = 'Suspenso para verificação de documentação fiscal';
        aprovadoEm = null;
      }

      const raiosPossiveis = [15, 20, 30, 40, 50, 60, 80, 100, 120, 150];
      const raioAtendimentoKm = raiosPossiveis[i % raiosPossiveis.length];

      // Logo e capa de exemplo (geradas localmente); a cada 7º fornecedor fica sem imagem para exercitar o fallback.
      const marca = i % 7 === 0 ? { logoUrl: null, capaUrl: null } : await gerarMarcaDemo(CATEGORIAS_LISTA[i % CATEGORIAS_LISTA.length], i);
      const perfil = await prisma.perfilFornecedor.create({
        data: {
          ...marca,
          usuarioId: usuarioFornecedor.id,
          nomeComercial,
          descricao: `Serviços profissionais de ${nomeComercial}. Especialistas em eventos sociais e corporativos de alto padrão com atendimento personalizado.`,
          municipioId: cidadeAlvo.codigoIbge,
          cidade: cidadeAlvo.nome,
          uf: cidadeAlvo.uf,
          bairroId: bairroObj.id,
          raioAtendimentoKm,
          telefone: `(11) 98${padNum}-${padNum}`,
          statusAprovacao,
          motivoStatus,
          aprovadoEm,
        },
      });

      perfisFornecedorCriados.push(perfil);

      // Fornecedores de exemplo verificados (os primeiros 15 aprovados):
      // Coerência com regra unificada: CNPJ válido + 3 fotos descritas no portfólio + verificação aprovada
      const deveSerVerificado = statusAprovacao === StatusAprovacaoFornecedor.APROVADO && i <= 15;
      if (deveSerVerificado) {
        const base12 = `10${String(i).padStart(6, '0')}0001`;
        const cnpjValido = calcularCnpjValido(base12);

        for (let f = 1; f <= 3; f++) {
          await prisma.fotoPortfolio.create({
            data: {
              perfilFornecedorId: perfil.id,
              arquivo: `demo_foto_${i}_${f}.webp`,
              miniatura: `demo_foto_${i}_${f}_thumb.webp`,
              largura: 1200,
              altura: 800,
              descricaoAlt: `Apresentação profissional de ${nomeComercial} - Foto ${f} de serviços em eventos`,
              ordem: f,
            },
          });
        }

        await prisma.verificacaoFornecedor.create({
          data: {
            perfilFornecedorId: perfil.id,
            cnpj: cnpjValido,
            razaoSocial: `${nomeComercial} LTDA`,
            telefoneVerificado: perfil.telefone ?? '(11) 98000-0000',
            comprovanteEnderecoDescricao: 'Comprovante cadastral e fiscal de endereço comercial',
            status: StatusVerificacao.APROVADO,
            analisadoPorId: adminUser.id,
            analisadoEm: new Date(),
          },
        });

        await prisma.perfilFornecedor.update({
          where: { id: perfil.id },
          data: { verificado: true },
        });
      }

      // Adicionar de 1 a 4 serviços por fornecedor
      const qtdServicos = (i % 4) + 1;
      const categoriaBase = CATEGORIAS_LISTA[i % CATEGORIAS_LISTA.length];

      for (let s = 1; s <= qtdServicos; s++) {
        const cat = s === 1 ? categoriaBase : CATEGORIAS_LISTA[(i + s) % CATEGORIAS_LISTA.length];
        const precoBase = (s * 850 + (i % 15) * 450) * 1.5;

        await prisma.servico.create({
          data: {
            perfilFornecedorId: perfil.id,
            categoria: cat,
            titulo: `Pacote ${cat.toLowerCase()} - Opção ${s}`,
            descricao: `Atendimento completo de ${cat.toLowerCase()} para até 150 pessoas com equipe especializada.`,
            precoBase,
            ativo: true,
          },
        });
      }

      // Adicionar de 1 a 3 pacotes por fornecedor
      const qtdPacotes = (i % 3) + 1;
      const titulosPacotes = ['Essencial', 'Intermediário', 'Premium'];
      for (let p = 0; p < qtdPacotes; p++) {
        const precoPacote = (p + 1) * 1200 + (i % 10) * 150;
        await prisma.pacote.create({
          data: {
            perfilFornecedorId: perfil.id,
            nome: `Pacote ${titulosPacotes[p]}`,
            descricao: `Serviço ${titulosPacotes[p].toLowerCase()} com itens inclusos para festas e recepções.`,
            precoAPartirDe: precoPacote,
            convidadosMin: 40,
            convidadosMax: 150 + p * 100,
            itensInclusos: ['Equipe especializada', 'Materiais básicos', 'Assessoria no local'],
            ativo: true,
            ordem: p,
          },
        });
      }

      // Bloqueio de agenda para alguns fornecedores para testes de disponibilidade e busca
      if (i % 4 === 0) {
        const dataBloqueio = new Date();
        dataBloqueio.setDate(dataBloqueio.getDate() + 14); // Daqui a 14 dias
        dataBloqueio.setUTCHours(0, 0, 0, 0);
        const dataFimBloqueio = new Date(dataBloqueio);
        dataFimBloqueio.setUTCHours(23, 59, 59, 999);

        await prisma.bloqueioAgenda.create({
          data: {
            perfilFornecedorId: perfil.id,
            dataInicio: dataBloqueio,
            dataFim: dataFimBloqueio,
            motivo: 'Férias / Agenda fechada para manutenção',
            origem: OrigemBloqueioAgenda.MANUAL,
          },
        });
      }
    }

    // 5. Criação de Eventos, Contratos, Propostas e Avaliações para os 3 Organizadores
    // 5.1 Eventos da Marina Alves
    const dataFuturaMarina = new Date();
    dataFuturaMarina.setMonth(dataFuturaMarina.getMonth() + 5);

    const eventoCasamento = await prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Casamento Marina & Gustavo',
        descricao: 'Casamento no campo para 180 convidados com cerimônia ao ar livre.',
        data: dataFuturaMarina,
        municipioId: 3550308, // São Paulo, SP
        cidade: 'São Paulo',
        uf: 'SP',
        endereco: 'Estrada das Palmeiras, 1500 - Sítio Santa Bárbara',
        convidadosEstimados: 180,
        status: StatusEvento.ATIVO,
      },
    });

    await prisma.orcamento.create({
      data: {
        eventoId: eventoCasamento.id,
        teto: 75000,
        categorias: {
          create: [
            { categoria: CategoriaServico.BUFFET, teto: 30000 },
            { categoria: CategoriaServico.DECORACAO, teto: 15000 },
            { categoria: CategoriaServico.FOTOGRAFIA, teto: 10000 },
            { categoria: CategoriaServico.MUSICA, teto: 8000 },
          ],
        },
      },
    });

    await prisma.tarefa.createMany({
      data: [
        { eventoId: eventoCasamento.id, titulo: 'Degustação do menu de doces', status: StatusTarefa.CONCLUIDA },
        { eventoId: eventoCasamento.id, titulo: 'Aprovar layout da decoração floral', status: StatusTarefa.EM_ANDAMENTO },
        { eventoId: eventoCasamento.id, titulo: 'Confirmar lista de músicas para entrada', status: StatusTarefa.PENDENTE },
      ],
    });

    const horaInicioCasamento = new Date(dataFuturaMarina);
    horaInicioCasamento.setHours(16, 0, 0, 0);

    const horaCerimoniaCasamento = new Date(dataFuturaMarina);
    horaCerimoniaCasamento.setHours(16, 30, 0, 0);

    await prisma.itemCronograma.createMany({
      data: [
        { eventoId: eventoCasamento.id, inicio: horaInicioCasamento, atividade: 'Chegada dos convidados', local: 'Recepção' },
        { eventoId: eventoCasamento.id, inicio: horaCerimoniaCasamento, atividade: 'Início da cerimônia', local: 'Gazebo principal' },
      ],
    });

    // Evento Passado da Marina
    const dataPassadaMarina = new Date();
    dataPassadaMarina.setMonth(dataPassadaMarina.getMonth() - 2);

    const eventoPassado = await prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Aniversário 30 Anos Marina',
        descricao: 'Festa intimista com música ao vivo e coquetéis.',
        data: dataPassadaMarina,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        endereco: 'Rua Oscar Freire, 420',
        convidadosEstimados: 60,
        status: StatusEvento.ATIVO,
      },
    });

    // 5.2 Solicitações, Propostas, Contratações e Avaliações
    const fornecedorAprovado1 = perfisFornecedorCriados[0];
    const fornecedorAprovado2 = perfisFornecedorCriados[1];
    const fornecedorAprovado3 = perfisFornecedorCriados[2];

    const solicitacaoPassada = await prisma.solicitacao.create({
      data: {
        eventoId: eventoPassado.id,
        perfilFornecedorId: fornecedorAprovado1.id,
        mensagem: 'Gostaria de orçamento de buffet para 60 convidados.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propostaPassada = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoPassada.id,
        valor: 7200,
        descricao: 'Buffet finger food completo com 6 horas de serviço e bebidas não alcoólicas.',
        validaAte: dataPassadaMarina,
        status: StatusProposta.ACEITA,
      },
    });

    const contratacaoPassada = await prisma.contratacao.create({
      data: {
        eventoId: eventoPassado.id,
        perfilFornecedorId: fornecedorAprovado1.id,
        propostaId: propostaPassada.id,
        valor: 7200,
        status: StatusContratacao.ATIVA,
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contratacaoPassada.id,
        valor: 7200,
        tipo: TipoPagamento.PAGAMENTO,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
      },
    });

    const inicioEventoPassado = new Date(dataPassadaMarina);
    inicioEventoPassado.setUTCHours(0, 0, 0, 0);
    const fimEventoPassado = new Date(dataPassadaMarina);
    fimEventoPassado.setUTCHours(23, 59, 59, 999);

    await prisma.bloqueioAgenda.create({
      data: {
        perfilFornecedorId: fornecedorAprovado1.id,
        contratacaoId: contratacaoPassada.id,
        origem: OrigemBloqueioAgenda.CONTRATACAO,
        dataInicio: inicioEventoPassado,
        dataFim: fimEventoPassado,
        motivo: `Contratação #${contratacaoPassada.id.slice(0, 8)}`,
      },
    });

    // Avaliação bilateral
    await prisma.avaliacao.create({
      data: {
        contratacaoId: contratacaoPassada.id,
        autor: PapelAvaliacao.ORGANIZADOR,
        nota: 5,
        comentario: 'Serviço impecável! Todos os convidados elogiaram a qualidade e pontualidade.',
      },
    });

    await prisma.avaliacao.create({
      data: {
        contratacaoId: contratacaoPassada.id,
        autor: PapelAvaliacao.FORNECEDOR,
        nota: 5,
        comentario: 'Excelente organizadora, comunicação rápida e espaço perfeito.',
      },
    });

    // Contratação cancelada para demonstrar cancelamentos
    const solicitacaoCancelada = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedorAprovado3.id,
        mensagem: 'Orçamento para som e iluminação da cerimônia.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propostaCancelada = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoCancelada.id,
        valor: 4500,
        descricao: 'Sonorização e microfones sem fio para cerimônia.',
        validaAte: dataFuturaMarina,
        status: StatusProposta.ACEITA,
      },
    });

    await prisma.contratacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedorAprovado3.id,
        propostaId: propostaCancelada.id,
        valor: 4500,
        status: StatusContratacao.CANCELADA,
        canceladaEm: new Date(),
        canceladoPor: PapelCancelamento.FORNECEDOR,
        motivoCancelamento: 'Imprevisto de agenda na data do evento.',
      },
    });

    // Contratação ativa futura para o casamento
    const solicitacaoAtiva = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedorAprovado2.id,
        mensagem: 'Orçamento para cobertura fotográfica e pré-wedding.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propostaAtiva = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoAtiva.id,
        valor: 8900,
        descricao: 'Cobertura fotográfica completa com 2 fotógrafos + álbum encadernado.',
        validaAte: dataFuturaMarina,
        status: StatusProposta.ACEITA,
      },
    });

    const contratacaoAtiva = await prisma.contratacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedorAprovado2.id,
        propostaId: propostaAtiva.id,
        valor: 8900,
        status: StatusContratacao.ATIVA,
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contratacaoAtiva.id,
        valor: 3560, // 40% de sinal
        tipo: TipoPagamento.PAGAMENTO,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
      },
    });

    // Mensagens de chat
    await prisma.mensagem.createMany({
      data: [
        {
          solicitacaoId: solicitacaoAtiva.id,
          autorId: marina.id,
          texto: 'Olá! Vocês fazem ensaio pré-wedding antes do casamento?',
        },
        {
          solicitacaoId: solicitacaoAtiva.id,
          autorId: fornecedorAprovado2.usuarioId,
          texto: 'Olá Marina! Sim, o ensaio pré-wedding já está incluído no pacote com ensaio externo.',
        },
        {
          solicitacaoId: solicitacaoAtiva.id,
          autorId: marina.id,
          texto: 'Excelente, acabamos de aprovar a proposta e pagar o sinal!',
        },
      ],
    });

    // Notificações
    await prisma.notificacao.createMany({
      data: [
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
          titulo: 'Nova proposta recebida',
          mensagem: `${fornecedorAprovado2.nomeComercial} enviou uma proposta para o Casamento Marina & Gustavo.`,
          link: `/app/pedidos/${solicitacaoAtiva.id}`,
          lidaEm: new Date(),
        },
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
          titulo: 'Nova mensagem',
          mensagem: `${fornecedorAprovado2.nomeComercial} respondeu no chat da solicitação.`,
          link: `/app/mensagens/${solicitacaoAtiva.id}`,
          lidaEm: null,
        },
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.CONTRATACAO_CANCELADA,
          titulo: 'Contratação cancelada',
          mensagem: `${fornecedorAprovado3.nomeComercial} cancelou a contratação. O valor foi estornado.`,
          link: `/app/contratacoes/${contratacaoPassada.id}`,
          lidaEm: null,
        },
      ],
    });

    // 5.3 Evento do Carlos (Belo Horizonte)
    const dataCarlos = new Date();
    dataCarlos.setMonth(dataCarlos.getMonth() + 4);

    await prisma.evento.create({
      data: {
        organizadorId: carlos.id,
        nome: 'Formatura Engenharia UFMG 2027',
        descricao: 'Baile de gala com jantar e banda ao vivo.',
        data: dataCarlos,
        municipioId: 3106200, // Belo Horizonte, MG
        cidade: 'Belo Horizonte',
        uf: 'MG',
        endereco: 'Av. Otacílio Negrão de Lima, 1200 - Pampulha',
        convidadosEstimados: 350,
        status: StatusEvento.ATIVO,
      },
    });

    // 5.4 Evento da Juliana (Recife)
    const dataJuliana = new Date();
    dataJuliana.setMonth(dataJuliana.getMonth() + 3);

    await prisma.evento.create({
      data: {
        organizadorId: juliana.id,
        nome: 'Bodas de Prata dos Pais',
        descricao: 'Almoço comemorativo e confraternização familiar.',
        data: dataJuliana,
        municipioId: 2611606, // Recife, PE
        cidade: 'Recife',
        uf: 'PE',
        endereco: 'Av. Boa Viagem, 2800',
        convidadosEstimados: 100,
        status: StatusEvento.ATIVO,
      },
    });

    console.log('\n======================================================');
    console.log('  CARGA DE DEMONSTRAÇÃO CONCLUÍDA COM SUCESSO');
    console.log('======================================================');
    console.log(`Total de usuários criados: ${TOTAL_FORNECEDORES + 4}`);
    console.log(`  - Administradores: 1`);
    console.log(`  - Organizadores: 3`);
    console.log(`  - Fornecedores: ${TOTAL_FORNECEDORES}`);
    console.log(`      * Aprovados: 95`);
    console.log(`      * Pendentes: 5`);
    console.log(`      * Suspensos: 2`);
    console.log(`Cidades com fornecedores: Salvador, SP, RJ, BH, Recife e municípios vizinhos.`);
    console.log('\nContas principais para teste (senha configurada via SEED_SENHA):');
    console.log(`  Admin:        admin${SUFIXO_EMAIL}`);
    console.log(`  Organizador:  marina.alves${SUFIXO_EMAIL}`);
    console.log(`  Organizador:  carlos.mendonca${SUFIXO_EMAIL}`);
    console.log(`  Organizador:  juliana.costa${SUFIXO_EMAIL}`);
    console.log(`  Fornecedor:   fornecedor001${SUFIXO_EMAIL} (São Paulo / Buffet)`);
    console.log(`  Fornecedor:   fornecedor002${SUFIXO_EMAIL} (Lauro de Freitas / Fotografia)`);
    console.log('======================================================\n');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  executarSeedDemo().catch((erro: unknown) => {
    console.error(`Erro na carga de demonstração: ${erro instanceof Error ? erro.message : String(erro)}`);
    process.exit(1);
  });
}
