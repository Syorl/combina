import 'dotenv/config';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AlvoDenuncia,
  CategoriaServico,
  FonteBairro,
  FormaPagamento,
  ModoPagamento,
  MotivoDenuncia,
  OrigemBloqueioAgenda,
  PapelAvaliacao,
  PapelCancelamento,
  PerfilUsuario,
  PrismaClient,
  SituacaoRespostaMudancaData,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusEvento,
  StatusMudancaData,
  StatusOcorrencia,
  StatusPagamento,
  StatusProposta,
  StatusSolicitacao,
  StatusTarefa,
  StatusVerificacao,
  TipoNotificacao,
  TipoOcorrencia,
  TipoPagamento,
} from '../generated/prisma/client';
import { VERSAO_TERMOS_ATUAL } from '../config/termos.config';
import { formatarCnpj } from '../shared/utils/cnpj.util';
import { gerarHashSenha } from '../shared/utils/senha';
import { normalizarNomeBusca } from '../modules/localidades/utils/localizacao.util';
import { limparCombinaAgora, popularCombinaAgora } from './seed-agora';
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

function gerarTermosCanonicosContrato(dados: {
  numero: string;
  organizadorNome: string;
  organizadorEmail: string;
  fornecedorNome: string;
  fornecedorEmail: string;
  fornecedorCnpj?: string | null;
  eventoNome: string;
  eventoData: Date | null;
  eventoLocal: string;
  servicoDescricao: string;
  valorTotal: number;
  valorSinal: number;
  percentualSinal: number;
  saldoRestante: number;
}): { termos: string; hashSha256: string } {
  const dataFormatada = dados.eventoData
    ? dados.eventoData.toISOString().slice(0, 10)
    : 'A definir';

  const cnpjFormatado = dados.fornecedorCnpj ?? 'Não informado';

  const termos = [
    `INSTRUMENTO PARTICULAR DE PRESTAÇÃO DE SERVIÇOS PARA EVENTOS - CONTRATO Nº ${dados.numero}`,
    '',
    '1. DAS PARTES',
    `CONTRATANTE: ${dados.organizadorNome.trim()} (e-mail: ${dados.organizadorEmail.trim()}).`,
    `CONTRATADA: ${dados.fornecedorNome.trim()} (e-mail: ${dados.fornecedorEmail.trim()}, CNPJ: ${cnpjFormatado}).`,
    '',
    '2. DO OBJETO E DO EVENTO',
    `2.1. O presente instrumento tem por objeto a prestação de serviços para o evento "${dados.eventoNome.trim()}", a realizar-se em ${dataFormatada}, na localidade de ${dados.eventoLocal.trim()}.`,
    `2.2. Descrição detalhada dos serviços: ${dados.servicoDescricao.trim()}.`,
    '',
    '3. DO PREÇO E DAS CONDIÇÕES DE PAGAMENTO',
    `3.1. Pela prestação dos serviços contratados, o CONTRATANTE pagará o valor total de R$ ${dados.valorTotal.toFixed(2)}.`,
    `3.2. SINAL / PRÉ-RESERVA: Pagamento inicial de R$ ${dados.valorSinal.toFixed(2)} (${dados.percentualSinal}% do valor total), mantido sob custódia pela plataforma Combina até a prestação dos serviços.`,
    `3.3. SALDO RESTANTE: R$ ${dados.saldoRestante.toFixed(2)}, com quitação conforme os prazos e condições pactuados.`,
    '',
    '4. DA POLÍTICA DE CANCELAMENTO E REEMBOLSO',
    '4.1. Cancelamento solicitado pelo CONTRATANTE com 7 (sete) ou mais dias de antecedência da data do evento confere direito a reembolso de 100% dos valores pagos.',
    '4.2. Cancelamento solicitado pelo CONTRATANTE com menos de 7 (sete) dias de antecedência da data do evento confere direito a reembolso de 50% dos valores pagos.',
    '4.3. Cancelamento motivado pela CONTRATADA implica em reembolso de 100% dos valores pagos ao CONTRATANTE a qualquer momento, além de registro de penalidade no perfil da CONTRATADA.',
    '4.4. Não é permitido o cancelamento de contratações após a realização da data do evento.',
    '',
    '5. DO ACEITE ELETRÔNICO E DA INTEGRIDADE',
    '5.1. As partes celebram este contrato em meio estritamente eletrônico na plataforma Combina, com carimbo de data/hora, endereço IP e identificador criptográfico SHA-256.',
    '5.2. O presente contrato torna-se imutável e irretratável a partir do primeiro aceite eletrônico registrado.',
  ].join('\n');

  const hashSha256 = createHash('sha256').update(termos, 'utf8').digest('hex');

  return { termos, hashSha256 };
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

      // Limpa registros do Combina Agora para idempotência
      await limparCombinaAgora(prisma);

      // Denúncias
      await prisma.denuncia.deleteMany({
        where: {
          OR: [
            { denuncianteId: { in: demoUserIds } },
            { decididaPorId: { in: demoUserIds } },
            { alvoId: { in: [...demoUserIds, ...fornecedorIds] } },
          ],
        },
      });

      const contratacoesExistentes = await prisma.contratacao.findMany({
        where: {
          OR: [
            { eventoId: { in: eventoIds } },
            { perfilFornecedorId: { in: fornecedorIds } },
          ],
        },
        select: { id: true },
      });
      const contratacaoIds = contratacoesExistentes.map((c) => c.id);

      // Ocorrências e histórico
      const ocorrenciasExistentes = await prisma.ocorrencia.findMany({
        where: {
          OR: [
            { autorId: { in: demoUserIds } },
            { contratacaoId: { in: contratacaoIds } },
          ],
        },
        select: { id: true },
      });
      const ocorrenciaIds = ocorrenciasExistentes.map((o) => o.id);

      await prisma.historicoOcorrencia.deleteMany({
        where: { ocorrenciaId: { in: ocorrenciaIds } },
      });
      await prisma.ocorrencia.deleteMany({
        where: { id: { in: ocorrenciaIds } },
      });

      // Mudança de data
      await prisma.respostaMudancaDataFornecedor.deleteMany({
        where: {
          OR: [
            { contratacaoId: { in: contratacaoIds } },
            { perfilFornecedorId: { in: fornecedorIds } },
          ],
        },
      });
      await prisma.solicitacaoMudancaData.deleteMany({
        where: { eventoId: { in: eventoIds } },
      });

      // Créditos e Favoritos
      await prisma.creditoOrganizador.deleteMany({
        where: {
          OR: [
            { organizadorId: { in: demoUserIds } },
            { contratacaoOrigemId: { in: contratacaoIds } },
            { contratacaoUsoId: { in: contratacaoIds } },
          ],
        },
      });
      await prisma.favorito.deleteMany({
        where: {
          OR: [
            { organizadorId: { in: demoUserIds } },
            { perfilFornecedorId: { in: fornecedorIds } },
            { eventoId: { in: eventoIds } },
          ],
        },
      });

      // Contratos
      await prisma.contrato.deleteMany({
        where: { contratacaoId: { in: contratacaoIds } },
      });

      // Avaliações
      await prisma.avaliacao.deleteMany({
        where: {
          OR: [
            { contratacaoId: { in: contratacaoIds } },
            { contratacao: { eventoId: { in: eventoIds } } },
            { contratacao: { perfilFornecedorId: { in: fornecedorIds } } },
          ],
        },
      });

      // Pagamentos
      await prisma.pagamento.deleteMany({
        where: {
          OR: [
            { contratacaoId: { in: contratacaoIds } },
            { contratacao: { eventoId: { in: eventoIds } } },
          ],
        },
      });

      // Bloqueios de agenda
      await prisma.bloqueioAgenda.deleteMany({
        where: {
          OR: [
            { perfilFornecedorId: { in: fornecedorIds } },
            { contratacaoId: { in: contratacaoIds } },
          ],
        },
      });

      // Contratações
      await prisma.contratacao.deleteMany({
        where: { id: { in: contratacaoIds } },
      });

      // Conversas leitura e silenciadas
      await prisma.conversaLeitura.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });
      await prisma.conversaSilenciada.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });

      // Mensagens
      await prisma.mensagem.deleteMany({
        where: {
          OR: [
            { autorId: { in: demoUserIds } },
            { solicitacao: { eventoId: { in: eventoIds } } },
            { solicitacao: { perfilFornecedorId: { in: fornecedorIds } } },
          ],
        },
      });

      // Propostas
      await prisma.proposta.deleteMany({
        where: {
          OR: [
            { solicitacao: { eventoId: { in: eventoIds } } },
            { solicitacao: { perfilFornecedorId: { in: fornecedorIds } } },
          ],
        },
      });

      // Solicitações
      await prisma.solicitacao.deleteMany({
        where: {
          OR: [
            { eventoId: { in: eventoIds } },
            { perfilFornecedorId: { in: fornecedorIds } },
          ],
        },
      });

      // Notificações
      await prisma.notificacao.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });

      // Tarefas, Cronograma, Orçamento e Membros
      await prisma.tarefa.deleteMany({
        where: {
          OR: [
            { eventoId: { in: eventoIds } },
            { responsavelId: { in: demoUserIds } },
          ],
        },
      });
      await prisma.itemCronograma.deleteMany({
        where: { eventoId: { in: eventoIds } },
      });
      await prisma.orcamentoCategoria.deleteMany({
        where: { orcamento: { eventoId: { in: eventoIds } } },
      });
      await prisma.orcamento.deleteMany({
        where: { eventoId: { in: eventoIds } },
      });
      await prisma.membroEvento.deleteMany({
        where: {
          OR: [
            { eventoId: { in: eventoIds } },
            { usuarioId: { in: demoUserIds } },
          ],
        },
      });

      // Fotos de portfólio e verificações
      await prisma.fotoPortfolio.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });
      await prisma.verificacaoFornecedor.deleteMany({
        where: {
          OR: [
            { perfilFornecedorId: { in: fornecedorIds } },
            { analisadoPorId: { in: demoUserIds } },
          ],
        },
      });

      // Visitas e visualizações diárias
      await prisma.visitaLoja.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });
      await prisma.visualizacaoFornecedorDiaria.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });

      // Pacotes e serviços
      await prisma.pacote.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });
      await prisma.servico.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });
      await prisma.respostaRapida.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });
      await prisma.modeloProposta.deleteMany({
        where: { perfilFornecedorId: { in: fornecedorIds } },
      });

      // Perfis Fornecedor
      await prisma.perfilFornecedor.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });

      // Eventos
      await prisma.evento.deleteMany({
        where: { id: { in: eventoIds } },
      });

      // Tabelas de sessão, troca de email, push, tokens e indicações
      await prisma.sessaoUsuario.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });
      await prisma.trocaEmail.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });
      await prisma.inscricaoPush.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });
      await prisma.preferenciaNotificacao.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });
      await prisma.tokenRecuperacaoSenha.deleteMany({
        where: { usuarioId: { in: demoUserIds } },
      });
      await prisma.indicacao.deleteMany({
        where: {
          OR: [
            { indicadorId: { in: demoUserIds } },
            { indicadoId: { in: demoUserIds } },
          ],
        },
      });

      // Usuários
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

    // 4. Criação dos 102 Fornecedores Fictícios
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

      // O fornecedor001 é o protagonista da apresentação do lado do fornecedor
      let nomeComercial = `${prefixo} ${sufixo} ${i > 30 ? i : ''}`.trim();
      if (i === 1) {
        nomeComercial = 'Atelier Buffet & Gastronomia';
      }

      const usuarioFornecedor = await prisma.usuario.create({
        data: {
          nome: i === 1 ? 'Chef Ricardo Guimarães' : `Representante ${nomeComercial}`,
          email: emailFornecedor,
          senhaHash,
          perfil: PerfilUsuario.FORNECEDOR,
          bloqueadoEm: i === 101 ? new Date() : null, // 1 suspenso com bloqueio de conta
          aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
          aceiteTermosEm: new Date(),
        },
      });

      // Cidade e bairro alvo (fornecedor001 fixo em São Paulo no bairro Jardins)
      let cidadeAlvo = CIDADES_ALVO[i % CIDADES_ALVO.length];
      let nomeBairro = cidadeAlvo.bairros[i % cidadeAlvo.bairros.length];
      if (i === 1) {
        cidadeAlvo = CIDADES_ALVO.find((c) => c.codigoIbge === 3550308)!; // São Paulo
        nomeBairro = 'Jardins';
      }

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

      const raiosPossiveis = [25, 30, 40, 50, 60, 80, 100, 120, 150];
      const raioAtendimentoKm = i === 1 ? 60 : raiosPossiveis[i % raiosPossiveis.length];

      // Logo e capa de exemplo (geradas localmente); a cada 7º fornecedor fica sem imagem para exercitar o fallback.
      const marca = i % 7 === 0 && i !== 1
        ? { logoUrl: null, capaUrl: null }
        : await gerarMarcaDemo(i === 1 ? CategoriaServico.BUFFET : CATEGORIAS_LISTA[i % CATEGORIAS_LISTA.length], i);

      const descricaoPerfil = i === 1
        ? 'Alta gastronomia para casamentos, formaturas e celebrações corporativas exclusivas. Cardápios autorais, ingredientes selecionados e equipe com treinamento de excelência.'
        : `Serviços profissionais de ${nomeComercial}. Especialistas em eventos sociais e corporativos de alto padrão com atendimento personalizado.`;

      let dataCriacaoFornecedor = new Date();
      if (i === 96) {
        dataCriacaoFornecedor = new Date(Date.now() - 80 * 3600 * 1000); // 80 horas atrás (> 72h)
      } else if (i === 97) {
        dataCriacaoFornecedor = new Date(Date.now() - 52 * 3600 * 1000); // 52 horas atrás (> 48h)
      }

      const perfil = await prisma.perfilFornecedor.create({
        data: {
          ...marca,
          usuarioId: usuarioFornecedor.id,
          nomeComercial,
          descricao: descricaoPerfil,
          municipioId: cidadeAlvo.codigoIbge,
          cidade: cidadeAlvo.nome,
          uf: cidadeAlvo.uf,
          bairroId: bairroObj.id,
          raioAtendimentoKm,
          telefone: `(11) 98${padNum}-${padNum}`,
          statusAprovacao,
          motivoStatus,
          aprovadoEm,
          criadoEm: dataCriacaoFornecedor,
        },
      });

      perfisFornecedorCriados.push(perfil);

      // 4 respostas rápidas de exemplo para cada fornecedor do seed (f9-08)
      await prisma.respostaRapida.createMany({
        data: [
          {
            perfilFornecedorId: perfil.id,
            titulo: 'Obrigado pelo contato',
            texto: 'Olá, {nome}! Obrigado pelo contato para o seu evento "{evento}". Como posso te ajudar?',
          },
          {
            perfilFornecedorId: perfil.id,
            titulo: 'Disponibilidade',
            texto: 'Olá, {nome}! Verifiquei a data {data} para {convidados} convidados e tenho disponibilidade na agenda para o seu evento.',
          },
          {
            perfilFornecedorId: perfil.id,
            titulo: 'Formas de pagamento',
            texto: 'Olá, {nome}! Trabalhamos com sinal na contratação e saldo antes do evento, com opções via PIX ou cartão de crédito em parcelas.',
          },
          {
            perfilFornecedorId: perfil.id,
            titulo: 'Pedir mais detalhes',
            texto: 'Olá, {nome}! Para montar uma proposta sob medida para {evento}, você poderia me contar mais sobre o horário, local e preferências do seu evento?',
          },
        ],
      });

      // Verificação de fornecedores:
      // 1 a 15: já aprovados e verificados (incluindo o fornecedor001)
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

      // Fornecedores 16 e 17: com pedido de verificação PENDENTE para a fila de moderação do Admin!
      if (i === 16 || i === 17) {
        const base12 = `20${String(i).padStart(6, '0')}0001`;
        const cnpjValido = calcularCnpjValido(base12);

        for (let f = 1; f <= 3; f++) {
          await prisma.fotoPortfolio.create({
            data: {
              perfilFornecedorId: perfil.id,
              arquivo: `demo_foto_${i}_${f}.webp`,
              miniatura: `demo_foto_${i}_${f}_thumb.webp`,
              largura: 1200,
              altura: 800,
              descricaoAlt: `Fotos da estrutura e atendimento de ${nomeComercial} - Portfólio oficial ${f}`,
              ordem: f,
            },
          });
        }

        await prisma.verificacaoFornecedor.create({
          data: {
            perfilFornecedorId: perfil.id,
            cnpj: cnpjValido,
            razaoSocial: `${nomeComercial} ME`,
            telefoneVerificado: perfil.telefone ?? '(11) 98111-2222',
            comprovanteEnderecoDescricao: 'Contrato social e comprovante de água e energia recente',
            status: StatusVerificacao.PENDENTE,
          },
        });
      }

      // Serviços
      if (i === 1) {
        // Serviços específicos para o fornecedor001 (Buffet)
        await prisma.servico.create({
          data: {
            perfilFornecedorId: perfil.id,
            categoria: CategoriaServico.BUFFET,
            titulo: 'Gastronomia para Casamentos e Recepções',
            descricao: 'Buffet completo com coquetel volante, jantar franco-americano e sobremesas finas.',
            precoBase: 9800,
            ativo: true,
          },
        });
        await prisma.servico.create({
          data: {
            perfilFornecedorId: perfil.id,
            categoria: CategoriaServico.BUFFET,
            titulo: 'Coquetel Finger Food Corporativo',
            descricao: 'Menu volante de alta gastronomia para eventos corporativos e lançamentos.',
            precoBase: 4500,
            ativo: true,
          },
        });
      } else {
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
      }

      // Pacotes
      if (i === 1) {
        // Exatamente 3 pacotes detalhados para o fornecedor001 conforme o roteiro do vídeo
        await prisma.pacote.create({
          data: {
            perfilFornecedorId: perfil.id,
            nome: 'Buffet Coquetel Finger Food',
            descricao: 'Menu contemporâneo com canapés frios e quentes servidos em porcelanas finger food, ideal para celebrações dinâmicas.',
            precoAPartirDe: 4500,
            convidadosMin: 30,
            convidadosMax: 100,
            itensInclusos: [
              '12 variedades de canapés sofisticados',
              '4 opções de mini empratados quentes',
              'Bebidas não alcoólicas premium e água aromatizada',
              'Garçons, copeiras e maître (4 horas de serviço)',
              'Louças, guardanapos de tecido e suporte de serviço',
            ],
            ativo: true,
            ordem: 0,
          },
        });

        await prisma.pacote.create({
          data: {
            perfilFornecedorId: perfil.id,
            nome: 'Buffet Jantar Franco-Americano',
            descricao: 'Nossa opção mais procurada para casamentos. Ilha de antepastos nobres, duas opções de pratos quentes e estação de sobremesas.',
            precoAPartirDe: 9800,
            convidadosMin: 50,
            convidadosMax: 200,
            itensInclusos: [
              'Ilha de antepastos com queijos finos e pães rústicos',
              'Menu de jantar com 2 proteínas e acompanhamentos nobres',
              'Estação de sobremesas artesanais',
              'Equipe completa de serviço e montagem (6 horas)',
              'Louças completas, talheres de inox e taças de cristal',
            ],
            ativo: true,
            ordem: 1,
          },
        });

        await prisma.pacote.create({
          data: {
            perfilFornecedorId: perfil.id,
            nome: 'Buffet Premium Experience',
            descricao: 'Experiência gastronômica ímpar com menu degustação assinado por chef executivo, estação ao vivo e coquetelaria integrada.',
            precoAPartirDe: 16500,
            convidadosMin: 80,
            convidadosMax: 350,
            itensInclusos: [
              'Menu degustação personalizado em 5 tempos',
              'Estação gastronômica ao vivo (risotos ou massas artesanais)',
              'Mesa de café e doces finos na finalização',
              'Coordenação gastronômica dedicada e brigada de salão de elite',
              'Prataria nobre, taças e sousplats inclusos',
            ],
            ativo: true,
            ordem: 2,
          },
        });
      } else {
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
      }

      // Bloqueios de agenda
      if (i === 1) {
        // Dois bloqueios manuais futuros no fornecedor001 conforme o roteiro do vídeo
        const d1 = new Date();
        d1.setDate(d1.getDate() + 10);
        d1.setUTCHours(0, 0, 0, 0);
        const f1 = new Date(d1);
        f1.setUTCHours(23, 59, 59, 999);

        await prisma.bloqueioAgenda.create({
          data: {
            perfilFornecedorId: perfil.id,
            dataInicio: d1,
            dataFim: f1,
            motivo: 'Manutenção e revisão geral de equipamentos de cozinha',
            origem: OrigemBloqueioAgenda.MANUAL,
          },
        });

        const d2 = new Date();
        d2.setDate(d2.getDate() + 25);
        d2.setUTCHours(0, 0, 0, 0);
        const f2 = new Date(d2);
        f2.setUTCHours(23, 59, 59, 999);

        await prisma.bloqueioAgenda.create({
          data: {
            perfilFornecedorId: perfil.id,
            dataInicio: d2,
            dataFim: f2,
            motivo: 'Evento corporativo particular fechado',
            origem: OrigemBloqueioAgenda.MANUAL,
          },
        });
      } else if (i % 4 === 0) {
        const dataBloqueio = new Date();
        dataBloqueio.setDate(dataBloqueio.getDate() + 14);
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

    const fornecedor001 = perfisFornecedorCriados[0];
    const fornecedor002 = perfisFornecedorCriados[1];
    const fornecedor003 = perfisFornecedorCriados[2];
    const fornecedor004 = perfisFornecedorCriados[3];
    const fornecedor005 = perfisFornecedorCriados[4];
    const fornecedor006 = perfisFornecedorCriados[5];

    // 5. Métricas do fornecedor001: 90 dias de visitas e visualizações realistas
    console.log('Gerando série histórica de 90 dias de métricas para fornecedor001...');
    const hoje = new Date();
    hoje.setUTCHours(0, 0, 0, 0);

    for (let diasAtras = 90; diasAtras >= 0; diasAtras--) {
      const dataDia = new Date(hoje.getTime() - diasAtras * 24 * 60 * 60 * 1000);
      dataDia.setUTCHours(0, 0, 0, 0);

      const diaDaSemana = dataDia.getUTCDay(); // 0 = Dom, 6 = Sáb
      const ehFimDeSemana = diaDaSemana === 5 || diaDaSemana === 6 || diaDaSemana === 0;

      // Curva com tendência suave de crescimento e pico aos finais de semana
      const baseTendencia = 18 + Math.floor((90 - diasAtras) / 6);
      const fatorFimSemana = ehFimDeSemana ? 14 : 0;
      const variacao = ((diasAtras * 7 + 13) % 9);
      const totalVisitas = baseTendencia + fatorFimSemana + variacao;

      await prisma.visitaLoja.create({
        data: {
          perfilFornecedorId: fornecedor001.id,
          dia: dataDia,
          total: totalVisitas,
        },
      });

      await prisma.visualizacaoFornecedorDiaria.create({
        data: {
          perfilFornecedorId: fornecedor001.id,
          data: dataDia,
          quantidade: totalVisitas,
        },
      });
    }

    // 6. Criação de Eventos dos Organizadores
    // 6.1 Evento Casamento Marina & Gustavo (Data futura: +5 meses)
    const dataFuturaMarina = new Date();
    dataFuturaMarina.setMonth(dataFuturaMarina.getMonth() + 5);

    const eventoCasamento = await prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Casamento Marina & Gustavo',
        descricao: 'Casamento no campo para 180 convidados com cerimônia ao ar livre e recepção gastronômica.',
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
        teto: 85000,
        categorias: {
          create: [
            { categoria: CategoriaServico.BUFFET, teto: 35000 },
            { categoria: CategoriaServico.DECORACAO, teto: 20000 },
            { categoria: CategoriaServico.FOTOGRAFIA, teto: 12000 },
            { categoria: CategoriaServico.MUSICA, teto: 9000 },
          ],
        },
      },
    });

    await prisma.tarefa.createMany({
      data: [
        { eventoId: eventoCasamento.id, titulo: 'Degustação do menu de doces e finger foods', status: StatusTarefa.CONCLUIDA },
        { eventoId: eventoCasamento.id, titulo: 'Aprovar layout da decoração floral no comparador', status: StatusTarefa.EM_ANDAMENTO },
        { eventoId: eventoCasamento.id, titulo: 'Confirmar lista de músicas para entrada da cerimônia', status: StatusTarefa.PENDENTE },
      ],
    });

    const horaInicioCasamento = new Date(dataFuturaMarina);
    horaInicioCasamento.setHours(16, 0, 0, 0);

    const horaCerimoniaCasamento = new Date(dataFuturaMarina);
    horaCerimoniaCasamento.setHours(16, 30, 0, 0);

    await prisma.itemCronograma.createMany({
      data: [
        { eventoId: eventoCasamento.id, inicio: horaInicioCasamento, atividade: 'Chegada dos convidados e recepção com coquetel', local: 'Gramado principal' },
        { eventoId: eventoCasamento.id, inicio: horaCerimoniaCasamento, atividade: 'Início da cerimônia ao ar livre', local: 'Gazebo decorado' },
      ],
    });

    // 6.2 Cenário 1: Contratação com Sinal Pago e Contrato Aceito SÓ pela Marina (para aceite do fornecedor001)
    const solicitacaoContrato = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor001.id,
        mensagem: 'Olá! Gostaríamos de contratar o pacote Buffet Premium Experience para o nosso casamento.',
        status: StatusSolicitacao.CONTRATADA,
        criadoEm: new Date(Date.now() - 3 * 3600 * 1000), // há 3 horas
      },
    });

    const propostaContrato = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoContrato.id,
        valor: 16500,
        percentualSinal: 40,
        valorSinal: 6600,
        saldoRestante: 9900,
        descricao: [
          'Buffet Premium Experience completo para 180 convidados',
          'Menu degustação em 5 tempos com estações gastronômicas ao vivo',
          'Coquetelaria clássica e autoral',
          'Mobiliário completo, louças finas, sousplats e prataria nobre',
          'Equipe com maître, chefs executivos e 12 garçons',
        ].join('\n'),
        validaAte: dataFuturaMarina,
        status: StatusProposta.ACEITA,
        criadoEm: new Date(Date.now() - 2.5 * 3600 * 1000), // 30 min após solicitação (resposta rápida!)
      },
    });

    const dataLimiteCancelamento = new Date(dataFuturaMarina);
    dataLimiteCancelamento.setDate(dataLimiteCancelamento.getDate() - 7);

    const saldoVencimentoCasamento = new Date(dataFuturaMarina);
    saldoVencimentoCasamento.setDate(saldoVencimentoCasamento.getDate() - 30);

    const contratacaoContrato = await prisma.contratacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor001.id,
        propostaId: propostaContrato.id,
        valor: 16500,
        percentualSinal: 40,
        valorSinal: 6600,
        saldoRestante: 9900,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 2 * 3600 * 1000),
        saldoVenceEm: saldoVencimentoCasamento,
        reciboSinal: `RC-SINAL-${propostaContrato.id.slice(0, 8).toUpperCase()}`,
        criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contratacaoContrato.id,
        tipo: TipoPagamento.PAGAMENTO,
        valor: 6600,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
        recibo: `RC-PIX-${contratacaoContrato.id.slice(0, 8).toUpperCase()}`,
        criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
      },
    });

    // Bloqueio de agenda por contratação para o fornecedor001 no dia do casamento
    const diaCasamentoInicio = new Date(dataFuturaMarina);
    diaCasamentoInicio.setUTCHours(0, 0, 0, 0);
    const diaCasamentoFim = new Date(dataFuturaMarina);
    diaCasamentoFim.setUTCHours(23, 59, 59, 999);

    await prisma.bloqueioAgenda.create({
      data: {
        perfilFornecedorId: fornecedor001.id,
        contratacaoId: contratacaoContrato.id,
        origem: OrigemBloqueioAgenda.CONTRATACAO,
        dataInicio: diaCasamentoInicio,
        dataFim: diaCasamentoFim,
        motivo: `Contratação #${contratacaoContrato.id.slice(0, 8)}`,
      },
    });

    // Contrato canônico: aceito pela organizadora e PENDENTE de aceite pelo fornecedor001!
    const agoraContrato = new Date();
    const anoContrato = agoraContrato.getFullYear();
    const mesContrato = String(agoraContrato.getMonth() + 1).padStart(2, '0');
    const numeroContrato = `CT-${anoContrato}${mesContrato}-${contratacaoContrato.id.slice(0, 8).toUpperCase()}`;

    const { termos: termosCanonicos, hashSha256 } = gerarTermosCanonicosContrato({
      numero: numeroContrato,
      organizadorNome: marina.nome,
      organizadorEmail: marina.email,
      fornecedorNome: fornecedor001.nomeComercial,
      fornecedorEmail: `fornecedor001${SUFIXO_EMAIL}`,
      fornecedorCnpj: '10.000.001/0001-20',
      eventoNome: eventoCasamento.nome,
      eventoData: eventoCasamento.data,
      eventoLocal: `${eventoCasamento.cidade}/${eventoCasamento.uf}`,
      servicoDescricao: propostaContrato.descricao,
      valorTotal: 16500,
      valorSinal: 6600,
      percentualSinal: 40,
      saldoRestante: 9900,
    });

    await prisma.contrato.create({
      data: {
        contratacaoId: contratacaoContrato.id,
        numero: numeroContrato,
        hashSha256,
        termos: termosCanonicos,
        aceiteOrganizadorEm: new Date(Date.now() - 1 * 3600 * 1000), // aceito há 1 hora por Marina
        aceiteOrganizadorIp: '189.12.*.*',
        aceiteOrganizadorUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Combina/1.0',
        aceiteFornecedorEm: null, // PENDENTE DE ACEITE PELO FORNECEDOR001
        aceiteFornecedorIp: null,
        aceiteFornecedorUserAgent: null,
      },
    });

    // 6.3 Cenário 2: Comparador de Propostas (3 propostas ABERTAS de fornecedores diferentes)
    const dataValidadeProposta = new Date();
    dataValidadeProposta.setMonth(dataValidadeProposta.getMonth() + 1);

    // Fornecedor A (fornecedor004 - Decoração)
    const solCompA = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor004.id,
        mensagem: 'Orçamento para projeto floral da cerimônia no gazebo e decoração das mesas dos convidados.',
        status: StatusSolicitacao.RESPONDIDA,
        criadoEm: new Date(Date.now() - 24 * 3600 * 1000),
      },
    });

    await prisma.proposta.create({
      data: {
        solicitacaoId: solCompA.id,
        valor: 14800,
        percentualSinal: 30,
        valorSinal: 4440,
        saldoRestante: 10360,
        descricao: [
          'Decoração floral com mix de flores nobres da estação',
          'Arco e passadeira botânica no gazebo da cerimônia',
          'Arranjos centrais para 20 mesas de convidados',
          'Buquê da noiva e lapelas exclusivas dos padrinhos',
          'Equipe de montagem, manutenção e desmontagem inclusas',
        ].join('\n'),
        validaAte: dataValidadeProposta,
        status: StatusProposta.ENVIADA,
        criadoEm: new Date(Date.now() - 23 * 3600 * 1000),
      },
    });

    // Fornecedor B (fornecedor005 - Decoração e Cenografia)
    const solCompB = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor005.id,
        mensagem: 'Orçamento completo para cenografia aérea botânica, luzes de filamento e mobiliário para lounges.',
        status: StatusSolicitacao.RESPONDIDA,
        criadoEm: new Date(Date.now() - 22 * 3600 * 1000),
      },
    });

    await prisma.proposta.create({
      data: {
        solicitacaoId: solCompB.id,
        valor: 18200,
        percentualSinal: 40,
        valorSinal: 7280,
        saldoRestante: 10920,
        descricao: [
          'Projeto cenográfico botânico completo em 3D',
          'Cenografia aérea com folhagens suspensas e luzes de filamento',
          'Lounges com sofás de couro e mobiliário rústico nobre',
          'Composição floral de alta densidade com orquídeas e lírios',
          'Coordenação e equipe de suporte presencial durante todo o evento',
        ].join('\n'),
        validaAte: dataValidadeProposta,
        status: StatusProposta.ENVIADA,
        criadoEm: new Date(Date.now() - 21 * 3600 * 1000),
      },
    });

    // Fornecedor C (fornecedor006 - Decoração Clássica)
    const solCompC = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor006.id,
        mensagem: 'Orçamento para arranjos florais de mesa, mesa do bolo e iluminação de entrada.',
        status: StatusSolicitacao.RESPONDIDA,
        criadoEm: new Date(Date.now() - 20 * 3600 * 1000),
      },
    });

    await prisma.proposta.create({
      data: {
        solicitacaoId: solCompC.id,
        valor: 12500,
        percentualSinal: 50,
        valorSinal: 6250,
        saldoRestante: 6250,
        descricao: [
          'Arranjos de mesa tradicionais com rosas brancas e eucalipto',
          'Decoração da mesa do bolo com suportes de cristal',
          'Iluminação cênica na passarela de entrada da cerimônia',
          'Desmontagem na mesma noite após o encerramento da festa',
        ].join('\n'),
        validaAte: dataValidadeProposta,
        status: StatusProposta.ENVIADA,
        criadoEm: new Date(Date.now() - 19 * 3600 * 1000),
      },
    });

    // 6.4 Cenário 3: Contratação com Fornecedor002 (Fotografia - ativa)
    const solicitacaoFoto = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor002.id,
        mensagem: 'Orçamento para cobertura fotográfica completa do casamento e ensaio pré-wedding.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propostaFoto = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoFoto.id,
        valor: 8900,
        percentualSinal: 40,
        valorSinal: 3560,
        saldoRestante: 5340,
        descricao: 'Cobertura fotográfica completa com 2 fotógrafos, ensaio externo pré-wedding e álbum impresso.',
        validaAte: dataFuturaMarina,
        status: StatusProposta.ACEITA,
      },
    });

    const contratacaoFoto = await prisma.contratacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor002.id,
        propostaId: propostaFoto.id,
        valor: 8900,
        percentualSinal: 40,
        valorSinal: 3560,
        saldoRestante: 5340,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 5 * 24 * 3600 * 1000),
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contratacaoFoto.id,
        valor: 3560,
        tipo: TipoPagamento.PAGAMENTO,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
      },
    });

    // 6.5 Cenário 4: Contratação Cancelada com Fornecedor003 (para demonstrar cancelamento)
    const solicitacaoCancelada = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor003.id,
        mensagem: 'Orçamento para sonorização e iluminação cênica da cerimônia.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propostaCancelada = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoCancelada.id,
        valor: 4500,
        percentualSinal: 40,
        valorSinal: 1800,
        saldoRestante: 2700,
        descricao: 'Sonorização e microfones sem fio para cerimônia.',
        validaAte: dataFuturaMarina,
        status: StatusProposta.ACEITA,
      },
    });

    await prisma.contratacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor003.id,
        propostaId: propostaCancelada.id,
        valor: 4500,
        status: StatusContratacao.CANCELADA,
        canceladaEm: new Date(Date.now() - 2 * 24 * 3600 * 1000),
        canceladoPor: PapelCancelamento.FORNECEDOR,
        motivoCancelamento: 'Imprevisto logístico de agenda na data selecionada.',
      },
    });

    // 7. Eventos Passados e Avaliações Ricas para Fornecedor001
    // 7.1 Evento Aniversário 30 Anos Marina (-2 meses)
    const dataPassadaMarina = new Date();
    dataPassadaMarina.setMonth(dataPassadaMarina.getMonth() - 2);

    const eventoPassadoMarina = await prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Aniversário 30 Anos Marina',
        descricao: 'Festa intimista com música ao vivo e coquetéis.',
        data: dataPassadaMarina,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        endereco: 'Rua Oscar Freire, 420 - Cerqueira César',
        convidadosEstimados: 60,
        status: StatusEvento.ATIVO,
      },
    });

    const solicitacaoPassadaMarina = await prisma.solicitacao.create({
      data: {
        eventoId: eventoPassadoMarina.id,
        perfilFornecedorId: fornecedor001.id,
        mensagem: 'Gostaria de orçamento de buffet finger food para 60 convidados.',
        status: StatusSolicitacao.CONTRATADA,
        criadoEm: new Date(dataPassadaMarina.getTime() - 20 * 24 * 3600 * 1000),
      },
    });

    const propostaPassadaMarina = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacaoPassadaMarina.id,
        valor: 7200,
        percentualSinal: 40,
        valorSinal: 2880,
        saldoRestante: 4320,
        descricao: 'Buffet finger food contemporâneo completo com 6 horas de serviço e bebidas não alcoólicas.',
        validaAte: dataPassadaMarina,
        status: StatusProposta.ACEITA,
        criadoEm: new Date(dataPassadaMarina.getTime() - 20 * 24 * 3600 * 1000 + 25 * 60 * 1000), // 25 min depois
      },
    });

    const contratacaoPassadaMarina = await prisma.contratacao.create({
      data: {
        eventoId: eventoPassadoMarina.id,
        perfilFornecedorId: fornecedor001.id,
        propostaId: propostaPassadaMarina.id,
        valor: 7200,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(dataPassadaMarina.getTime() - 15 * 24 * 3600 * 1000),
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contratacaoPassadaMarina.id,
        valor: 7200,
        tipo: TipoPagamento.PAGAMENTO,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
      },
    });

    // Avaliação 1 do fornecedor001 (Marina) com resposta rica
    await prisma.avaliacao.create({
      data: {
        contratacaoId: contratacaoPassadaMarina.id,
        autor: PapelAvaliacao.ORGANIZADOR,
        nota: 5,
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
        etiquetas: ['PONTUAL', 'ATENDIMENTO_TOP', 'QUALIDADE_IMPECAVEL'],
        revelada: true,
        reveladaEm: new Date(dataPassadaMarina.getTime() + 2 * 24 * 3600 * 1000),
        comentario: 'Serviço absolutamente impecável! Todos os convidados elogiaram o sabor dos canapés e a atenção da equipe. O Chef Ricardo cuidou de cada detalhe.',
        resposta: 'Muito obrigado pelas palavras gentis, Marina! Foi uma imensa alegria fazer parte da comemoração dos seus 30 anos. Conte conosco sempre!',
        respondidaEm: new Date(dataPassadaMarina.getTime() + 3 * 24 * 3600 * 1000),
      },
    });

    await prisma.avaliacao.create({
      data: {
        contratacaoId: contratacaoPassadaMarina.id,
        autor: PapelAvaliacao.FORNECEDOR,
        nota: 5,
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
        etiquetas: ['EDUCADO', 'PAGOU_CERTINHO', 'COMUNICACAO_CLARA'],
        revelada: true,
        reveladaEm: new Date(dataPassadaMarina.getTime() + 2 * 24 * 3600 * 1000),
        comentario: 'Organizadora fantástica! Alinhamento perfeito, pontualidade e excelente comunicação.',
      },
    });

    // 7.2 Evento Passado de Carlos Mendonça (Coquetel Empresarial, -45 dias)
    const dataPassadaCarlos = new Date(Date.now() - 45 * 24 * 3600 * 1000);
    const eventoPassadoCarlos = await prisma.evento.create({
      data: {
        organizadorId: carlos.id,
        nome: 'Coquetel Anual Inovação Tech',
        descricao: 'Coquetel de encerramento de ciclo com clientes e parceiros.',
        data: dataPassadaCarlos,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        endereco: 'Av. Paulista, 1842',
        convidadosEstimados: 80,
        status: StatusEvento.ATIVO,
      },
    });

    const solCarlosPassada = await prisma.solicitacao.create({
      data: {
        eventoId: eventoPassadoCarlos.id,
        perfilFornecedorId: fornecedor001.id,
        mensagem: 'Orçamento de coquetel finger food para 80 executivos.',
        status: StatusSolicitacao.CONTRATADA,
        criadoEm: new Date(dataPassadaCarlos.getTime() - 10 * 24 * 3600 * 1000),
      },
    });

    const propCarlosPassada = await prisma.proposta.create({
      data: {
        solicitacaoId: solCarlosPassada.id,
        valor: 10400,
        percentualSinal: 40,
        valorSinal: 4160,
        saldoRestante: 6240,
        descricao: 'Buffet coquetel executivo com mini empratados quentes e serviço completo.',
        validaAte: dataPassadaCarlos,
        status: StatusProposta.ACEITA,
        criadoEm: new Date(dataPassadaCarlos.getTime() - 10 * 24 * 3600 * 1000 + 20 * 60 * 1000), // 20 min depois
      },
    });

    const contCarlosPassada = await prisma.contratacao.create({
      data: {
        eventoId: eventoPassadoCarlos.id,
        perfilFornecedorId: fornecedor001.id,
        propostaId: propCarlosPassada.id,
        valor: 10400,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(dataPassadaCarlos.getTime() - 7 * 24 * 3600 * 1000),
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contCarlosPassada.id,
        valor: 10400,
        tipo: TipoPagamento.PAGAMENTO,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
      },
    });

    // Avaliação 2 do fornecedor001 (Carlos) com resposta
    await prisma.avaliacao.create({
      data: {
        contratacaoId: contCarlosPassada.id,
        autor: PapelAvaliacao.ORGANIZADOR,
        nota: 5,
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
        etiquetas: ['PONTUAL', 'CUMPRIU_COMBINADO', 'CAPRICHADO'],
        revelada: true,
        reveladaEm: new Date(dataPassadaCarlos.getTime() + 1 * 24 * 3600 * 1000),
        comentario: 'Pontualidade britânica, apresentação impecável e comida elogiadíssima pela diretoria da empresa. O serviço volante fluiu com maestria.',
        resposta: 'Muito obrigado, Carlos! Nosso objetivo é sempre entregar alta gastronomia com eficiência executiva. Grande abraço à equipe!',
        respondidaEm: new Date(dataPassadaCarlos.getTime() + 2 * 24 * 3600 * 1000),
      },
    });

    // Avaliação do fornecedor para Carlos (nota variada 4.4 para demonstração)
    await prisma.avaliacao.create({
      data: {
        contratacaoId: contCarlosPassada.id,
        autor: PapelAvaliacao.FORNECEDOR,
        nota: 4.4,
        qualidade: 4,
        pontualidade: 4,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 4,
        etiquetas: ['PAGOU_CERTINHO', 'COMUNICACAO_CLARA', 'LOCAL_ORGANIZADO'],
        revelada: true,
        reveladaEm: new Date(dataPassadaCarlos.getTime() + 1 * 24 * 3600 * 1000),
        comentario: 'Ótimo cliente corporativo, pagamento em dia e briefing claro.',
      },
    });

    // 7.3 Evento Passado de Juliana Costa (Mini Wedding, -70 dias)
    const dataPassadaJuliana = new Date(Date.now() - 70 * 24 * 3600 * 1000);
    const eventoPassadoJuliana = await prisma.evento.create({
      data: {
        organizadorId: juliana.id,
        nome: 'Mini Wedding Juliana & Marcelo',
        descricao: 'Cerimônia intimista e almoço em família para 50 pessoas.',
        data: dataPassadaJuliana,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        endereco: 'Rua Groenlândia, 780',
        convidadosEstimados: 50,
        status: StatusEvento.ATIVO,
      },
    });

    const solJulianaPassada = await prisma.solicitacao.create({
      data: {
        eventoId: eventoPassadoJuliana.id,
        perfilFornecedorId: fornecedor001.id,
        mensagem: 'Orçamento para mini wedding de 50 convidados com almoço franco-americano.',
        status: StatusSolicitacao.CONTRATADA,
        criadoEm: new Date(dataPassadaJuliana.getTime() - 15 * 24 * 3600 * 1000),
      },
    });

    const propJulianaPassada = await prisma.proposta.create({
      data: {
        solicitacaoId: solJulianaPassada.id,
        valor: 8500,
        percentualSinal: 40,
        valorSinal: 3400,
        saldoRestante: 5100,
        descricao: 'Buffet completo franco-americano para mini wedding.',
        validaAte: dataPassadaJuliana,
        status: StatusProposta.ACEITA,
        criadoEm: new Date(dataPassadaJuliana.getTime() - 15 * 24 * 3600 * 1000 + 18 * 60 * 1000), // 18 min depois
      },
    });

    const contJulianaPassada = await prisma.contratacao.create({
      data: {
        eventoId: eventoPassadoJuliana.id,
        perfilFornecedorId: fornecedor001.id,
        propostaId: propJulianaPassada.id,
        valor: 8500,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(dataPassadaJuliana.getTime() - 12 * 24 * 3600 * 1000),
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contJulianaPassada.id,
        valor: 8500,
        tipo: TipoPagamento.PAGAMENTO,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
      },
    });

    // Avaliação 3 do fornecedor001 (Juliana) com resposta — Juliana fica com <3 avaliações ("Novo no Combina")
    await prisma.avaliacao.create({
      data: {
        contratacaoId: contJulianaPassada.id,
        autor: PapelAvaliacao.ORGANIZADOR,
        nota: 4.8,
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 4,
        etiquetas: ['QUALIDADE_IMPECAVEL', 'ATENDIMENTO_TOP', 'CAPRICHADO'],
        revelada: true,
        reveladaEm: new Date(dataPassadaJuliana.getTime() + 1 * 24 * 3600 * 1000),
        comentario: 'Tudo perfeito e maravilhoso! Todos os convidados saíram encantados com os pratos e as sobremesas.',
        resposta: 'Felicidades sempre ao casal, Juliana! Foi um prazer imenso participar desse dia tão especial.',
        respondidaEm: new Date(dataPassadaJuliana.getTime() + 2 * 24 * 3600 * 1000),
      },
    });

    await prisma.avaliacao.create({
      data: {
        contratacaoId: contJulianaPassada.id,
        autor: PapelAvaliacao.FORNECEDOR,
        nota: 5,
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
        etiquetas: ['EDUCADO', 'RESPEITOU_HORARIOS'],
        revelada: true,
        reveladaEm: new Date(dataPassadaJuliana.getTime() + 1 * 24 * 3600 * 1000),
        comentario: 'Primeira contratação excelente com a Juliana!',
      },
    });

    // 8. Eventos Futuros de Carlos e Juliana
    // 8.1 Evento de Carlos (Formatura em Belo Horizonte, +4 meses)
    const dataCarlos = new Date();
    dataCarlos.setMonth(dataCarlos.getMonth() + 4);

    const eventoCarlos = await prisma.evento.create({
      data: {
        organizadorId: carlos.id,
        nome: 'Formatura Engenharia UFMG 2027',
        descricao: 'Baile de gala com jantar completo e atrações musicais para 350 formandos e convidados.',
        data: dataCarlos,
        municipioId: 3106200, // Belo Horizonte, MG
        cidade: 'Belo Horizonte',
        uf: 'MG',
        endereco: 'Av. Otacílio Negrão de Lima, 1200 - Pampulha',
        convidadosEstimados: 350,
        status: StatusEvento.ATIVO,
      },
    });

    // Solicitação de Carlos para fornecedor001 (gera notificação e mensagem NÃO LIDA para fornecedor001!)
    const solicitacaoCarlosForn1 = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedor001.id,
        mensagem: 'Olá Chef Ricardo! Vocês possuem capacidade e logística para atender nosso baile de formatura com estações temáticas em Belo Horizonte?',
        status: StatusSolicitacao.PENDENTE,
        criadoEm: new Date(Date.now() - 25 * 60 * 1000), // há 25 minutos
      },
    });

    // 8.2 Evento de Juliana (Recife, +3 meses)
    const dataJuliana = new Date();
    dataJuliana.setMonth(dataJuliana.getMonth() + 3);

    await prisma.evento.create({
      data: {
        organizadorId: juliana.id,
        nome: 'Bodas de Prata dos Pais',
        descricao: 'Almoço comemorativo e confraternização familiar para 100 convidados.',
        data: dataJuliana,
        municipioId: 2611606, // Recife, PE
        cidade: 'Recife',
        uf: 'PE',
        endereco: 'Av. Boa Viagem, 2800',
        convidadosEstimados: 100,
        status: StatusEvento.ATIVO,
      },
    });

    // 8.3 Cenários de Operação Admin (Atenção, Financeiro, Riscos e Agenda - f7-22)
    console.log('Criando cenários para atenção, riscos e financeiro do admin...');

    const fornecedor007 = perfisFornecedorCriados[6];
    const fornecedor008 = perfisFornecedorCriados[7];
    const fornecedor009 = perfisFornecedorCriados[8];
    const fornecedor010 = perfisFornecedorCriados[9];
    const fornecedor011 = perfisFornecedorCriados[10];
    const fornecedorSuspenso = perfisFornecedorCriados[100]; // Fornecedor 101 (suspenso)

    // (A) Contratação com Saldo Vencido (Carlos - Formatura)
    const solSaldoVencido = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedor008.id,
        mensagem: 'Orçamento para banda baile e som de formatura.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propSaldoVencido = await prisma.proposta.create({
      data: {
        solicitacaoId: solSaldoVencido.id,
        valor: 8000,
        percentualSinal: 40,
        valorSinal: 3200,
        saldoRestante: 4800,
        descricao: 'Banda completa de formatura e iluminação de pista.',
        validaAte: dataCarlos,
        status: StatusProposta.ACEITA,
      },
    });

    const contSaldoVencido = await prisma.contratacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedor008.id,
        propostaId: propSaldoVencido.id,
        valor: 8000,
        percentualSinal: 40,
        valorSinal: 3200,
        saldoRestante: 4800,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 20 * 24 * 3600 * 1000),
        saldoVenceEm: new Date(Date.now() - 3 * 24 * 3600 * 1000), // VENCIDO HÁ 3 DIAS!
        saldoPagoEm: null,
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contSaldoVencido.id,
        tipo: TipoPagamento.PAGAMENTO,
        valor: 3200,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
        recibo: `RC-SINAL-${contSaldoVencido.id.slice(0, 8).toUpperCase()}`,
      },
    });

    // (B) Contratação com Pré-reserva Expirada e Sinal Não Pago
    const solPreReserva = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedor009.id,
        mensagem: 'Orçamento para bar de caipirinhas.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propPreReserva = await prisma.proposta.create({
      data: {
        solicitacaoId: solPreReserva.id,
        valor: 5000,
        percentualSinal: 40,
        valorSinal: 2000,
        saldoRestante: 3000,
        descricao: 'Bar de coquetéis e caipirinhas com barmen especializados.',
        validaAte: dataCarlos,
        status: StatusProposta.ACEITA,
      },
    });

    await prisma.contratacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedor009.id,
        propostaId: propPreReserva.id,
        valor: 5000,
        percentualSinal: 40,
        valorSinal: 2000,
        saldoRestante: 3000,
        status: StatusContratacao.ATIVA,
        preReservaExpiraEm: new Date(Date.now() - 12 * 3600 * 1000), // EXPIRADA HÁ 12H!
        sinalPagoEm: null,
      },
    });

    // (C) Repasse a Liberar Hoje (Evento de Marina ocorrido há 4 dias, 2 dias úteis concluídos)
    const dataEventoRepasse = new Date(Date.now() - 4 * 24 * 3600 * 1000);
    const eventoRepasseLiberar = await prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Jantar Degustação dos Padrinhos',
        descricao: 'Jantar íntimo de alinhamento com os padrinhos do casamento.',
        data: dataEventoRepasse,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        convidadosEstimados: 25,
        status: StatusEvento.ATIVO,
      },
    });

    const solRepasse = await prisma.solicitacao.create({
      data: {
        eventoId: eventoRepasseLiberar.id,
        perfilFornecedorId: fornecedor007.id,
        mensagem: 'Orçamento para jantar volante com 25 pessoas.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propRepasse = await prisma.proposta.create({
      data: {
        solicitacaoId: solRepasse.id,
        valor: 5500,
        percentualSinal: 40,
        valorSinal: 2200,
        saldoRestante: 3300,
        descricao: 'Jantar volante e harmonização de vinhos.',
        validaAte: dataEventoRepasse,
        status: StatusProposta.ACEITA,
      },
    });

    const contRepasseLiberar = await prisma.contratacao.create({
      data: {
        eventoId: eventoRepasseLiberar.id,
        perfilFornecedorId: fornecedor007.id,
        propostaId: propRepasse.id,
        valor: 5500,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(dataEventoRepasse.getTime() - 20 * 24 * 3600 * 1000),
        saldoPagoEm: new Date(dataEventoRepasse.getTime() - 5 * 24 * 3600 * 1000),
        saldoRestante: 0,
        repassadoEm: null, // NÃO REPASSADO AINDA!
      },
    });

    await prisma.pagamento.create({
      data: {
        contratacaoId: contRepasseLiberar.id,
        tipo: TipoPagamento.PAGAMENTO,
        valor: 5500,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
        repassadoEm: null,
      },
    });

    // (D) Evento na Semana com Pendência (daqui a 36h)
    const dataEventoSemana = new Date(Date.now() + 36 * 3600 * 1000);
    const eventoSemana = await prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Recepção Boas-Vindas Família',
        descricao: 'Coquetel de acolhida para familiares que vieram de fora.',
        data: dataEventoSemana,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        convidadosEstimados: 35,
        status: StatusEvento.ATIVO,
      },
    });

    const solSemana = await prisma.solicitacao.create({
      data: {
        eventoId: eventoSemana.id,
        perfilFornecedorId: fornecedor010.id,
        mensagem: 'Orçamento para arranjos florais de boas-vindas.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propSemana = await prisma.proposta.create({
      data: {
        solicitacaoId: solSemana.id,
        valor: 4200,
        percentualSinal: 40,
        valorSinal: 1680,
        saldoRestante: 2520,
        descricao: 'Arranjos e iluminação para recepção intimista.',
        validaAte: dataEventoSemana,
        status: StatusProposta.ACEITA,
      },
    });

    await prisma.contratacao.create({
      data: {
        eventoId: eventoSemana.id,
        perfilFornecedorId: fornecedor010.id,
        propostaId: propSemana.id,
        valor: 4200,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 15 * 24 * 3600 * 1000),
        saldoVenceEm: new Date(Date.now() - 1 * 24 * 3600 * 1000), // Saldo vencido antes do evento!
        saldoPagoEm: null,
        saldoRestante: 2520,
      },
    });

    // (E) Contratação com Disputa / Ocorrência Aberta
    const solOcorrencia = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor011.id,
        mensagem: 'Orçamento para pista de LED e efeitos especiais.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propOcorrencia = await prisma.proposta.create({
      data: {
        solicitacaoId: solOcorrencia.id,
        valor: 3800,
        percentualSinal: 40,
        valorSinal: 1520,
        saldoRestante: 2280,
        descricao: 'Pista de LED Paris e máquina de fumaça cênica.',
        validaAte: dataFuturaMarina,
        status: StatusProposta.ACEITA,
      },
    });

    const contOcorrencia = await prisma.contratacao.create({
      data: {
        eventoId: eventoCasamento.id,
        perfilFornecedorId: fornecedor011.id,
        propostaId: propOcorrencia.id,
        valor: 3800,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 5 * 24 * 3600 * 1000),
      },
    });

    const ocorrenciaCriada = await prisma.ocorrencia.create({
      data: {
        protocolo: 'OC-202611-001',
        contratacaoId: contOcorrencia.id,
        autorId: marina.id,
        papelAutor: PapelAvaliacao.ORGANIZADOR,
        tipo: TipoOcorrencia.QUALIDADE_DIVERGENTE,
        descricao: 'Divergência nas dimensões e resolução da pista de LED apresentada na amostra.',
        status: StatusOcorrencia.ABERTA,
      },
    });

    await prisma.historicoOcorrencia.create({
      data: {
        ocorrenciaId: ocorrenciaCriada.id,
        atorId: marina.id,
        titulo: 'Ocorrência registrada',
        descricao: 'Organizador solicitou mediação da moderação.',
      },
    });

    // (F) Mudança de Data Pendente
    const solMudancaData = await prisma.solicitacaoMudancaData.create({
      data: {
        eventoId: eventoCasamento.id,
        dataAtual: dataFuturaMarina,
        novaDataProposta: new Date(dataFuturaMarina.getTime() + 7 * 24 * 3600 * 1000),
        status: StatusMudancaData.PENDENTE,
        prazoRespostaEm: new Date(Date.now() + 3 * 24 * 3600 * 1000),
      },
    });

    await prisma.respostaMudancaDataFornecedor.create({
      data: {
        solicitacaoMudancaId: solMudancaData.id,
        contratacaoId: contratacaoFoto.id,
        perfilFornecedorId: fornecedor002.id,
        situacao: SituacaoRespostaMudancaData.PENDENTE,
      },
    });

    // (G) Contratação com Fornecedor Suspenso (Ativa risco FORNECEDOR_SUSPENSO)
    const solSuspenso = await prisma.solicitacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedorSuspenso.id,
        mensagem: 'Orçamento para serviço gráfico de convites.',
        status: StatusSolicitacao.CONTRATADA,
      },
    });

    const propSuspenso = await prisma.proposta.create({
      data: {
        solicitacaoId: solSuspenso.id,
        valor: 2500,
        percentualSinal: 40,
        valorSinal: 1000,
        saldoRestante: 1500,
        descricao: 'Convites clássicos em letterpress.',
        validaAte: dataCarlos,
        status: StatusProposta.ACEITA,
      },
    });

    await prisma.contratacao.create({
      data: {
        eventoId: eventoCarlos.id,
        perfilFornecedorId: fornecedorSuspenso.id,
        propostaId: propSuspenso.id,
        valor: 2500,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 10 * 24 * 3600 * 1000),
      },
    });

    // 9. Mensagens de Chat e Conversas em Tempo Real
    console.log('Criando conversas com mensagens realistas e status de leitura...');

    // 9.1 Conversa Marina x Fornecedor001 (Buffet - Casamento)
    // Mensagens trocadas onde a última mensagem do fornecedor NÃO foi lida por Marina (badge ativo!)
    await prisma.mensagem.createMany({
      data: [
        {
          solicitacaoId: solicitacaoContrato.id,
          autorId: marina.id,
          texto: 'Olá Chef Ricardo! Revisamos a proposta e amamos os itens do Buffet Premium. É possível personalizar o cardápio com opções veganas?',
          criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
        },
        {
          solicitacaoId: solicitacaoContrato.id,
          autorId: fornecedor001.usuarioId,
          texto: 'Olá Marina! Perfeitamente. Adaptamos até 20% do menu para opções veganas artesanais sem acréscimo no valor total.',
          criadoEm: new Date(Date.now() - 1.8 * 3600 * 1000),
        },
        {
          solicitacaoId: solicitacaoContrato.id,
          autorId: marina.id,
          texto: 'Sensacional! Acabei de aprovar a proposta, efetuar o pagamento do sinal via Pix e assinar o contrato na plataforma.',
          criadoEm: new Date(Date.now() - 1 * 3600 * 1000),
        },
        {
          solicitacaoId: solicitacaoContrato.id,
          autorId: fornecedor001.usuarioId,
          texto: 'Excelente, Marina! Confirmamos o sinal em custódia. Estou revisando o contrato da nossa parte e registrarei o aceite eletrônico hoje mesmo!',
          criadoEm: new Date(Date.now() - 15 * 60 * 1000), // há 15 minutos (não lida por Marina)
        },
      ],
    });

    // Leitura: Fornecedor001 leu tudo; Marina leu até há 30 min (logo a última mensagem de 15 min atrás NÃO ESTÁ LIDA!)
    await prisma.conversaLeitura.create({
      data: {
        usuarioId: fornecedor001.usuarioId,
        solicitacaoId: solicitacaoContrato.id,
        lidaAte: new Date(),
        arquivada: false,
      },
    });

    await prisma.conversaLeitura.create({
      data: {
        usuarioId: marina.id,
        solicitacaoId: solicitacaoContrato.id,
        lidaAte: new Date(Date.now() - 30 * 60 * 1000), // Marina tem 1 mensagem não lida nesta conversa
        arquivada: false,
      },
    });

    // 9.2 Conversa Marina x Fornecedor002 (Fotografia - Casamento)
    // Fotógrafo mandou mensagem há 40 min que Marina não leu
    await prisma.mensagem.createMany({
      data: [
        {
          solicitacaoId: solicitacaoFoto.id,
          autorId: marina.id,
          texto: 'Olá! Qual seria o melhor horário para iniciarmos o ensaio pré-wedding externo no sítio?',
          criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
        },
        {
          solicitacaoId: solicitacaoFoto.id,
          autorId: fornecedor002.usuarioId,
          texto: 'Olá Marina! O ideal é iniciarmos por volta das 16h para aproveitarmos a melhor luz natural do entardecer ("golden hour"). O que acha?',
          criadoEm: new Date(Date.now() - 40 * 60 * 1000), // não lida por Marina
        },
      ],
    });

    await prisma.conversaLeitura.create({
      data: {
        usuarioId: marina.id,
        solicitacaoId: solicitacaoFoto.id,
        lidaAte: new Date(Date.now() - 90 * 60 * 1000), // Marina tem outra não lida aqui
        arquivada: false,
      },
    });

    // 9.3 Conversa Carlos x Fornecedor001 (Formatura UFMG)
    // Carlos mandou mensagem há 20 min que o Fornecedor001 AINDA NÃO LEU! (badge ativo no fornecedor001)
    await prisma.mensagem.create({
      data: {
        solicitacaoId: solicitacaoCarlosForn1.id,
        autorId: carlos.id,
        texto: 'Boa tarde Chef Ricardo! Gostaria de agendar uma reunião remota para alinharmos os detalhes do cardápio volante da nossa formatura.',
        criadoEm: new Date(Date.now() - 20 * 60 * 1000),
      },
    });

    // Não criamos ConversaLeitura para o fornecedor001 aqui -> gera 1 NÃO LIDA para o fornecedor001!

    // 9.4 Conversa Arquivada: Marina e Fornecedor do Aniversário Passado
    // Exercita a aba de conversas arquivadas e a ação de arquivar/desarquivar
    await prisma.mensagem.create({
      data: {
        solicitacaoId: solicitacaoPassadaMarina.id,
        autorId: fornecedor001.usuarioId,
        texto: 'Agradecemos a preferência! Caso precise do recibo em PDF com carimbo, já está disponível na contratação.',
        criadoEm: new Date(dataPassadaMarina.getTime() + 4 * 24 * 3600 * 1000),
      },
    });

    await prisma.conversaLeitura.create({
      data: {
        usuarioId: marina.id,
        solicitacaoId: solicitacaoPassadaMarina.id,
        lidaAte: new Date(),
        arquivada: true, // Arquivada para a Marina
      },
    });

    // 10. Notificações Variadas (Lidas e Não Lidas)
    // Notificações para Marina
    await prisma.notificacao.createMany({
      data: [
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.SINAL_PAGO,
          titulo: 'Sinal pago com sucesso',
          mensagem: 'O pagamento do sinal de R$ 6.600,00 foi confirmado via Pix e mantido sob custódia segura na plataforma.',
          link: `/app/contratacoes/${contratacaoContrato.id}`,
          lidaEm: null, // NÃO LIDA
          criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
        },
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
          titulo: 'Nova mensagem de Atelier Buffet & Gastronomia',
          mensagem: 'Chef Ricardo enviou uma mensagem sobre o contrato e o menu do casamento.',
          link: `/app/mensagens/${solicitacaoContrato.id}`,
          lidaEm: null, // NÃO LIDA
          criadoEm: new Date(Date.now() - 15 * 60 * 1000),
        },
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
          titulo: 'Nova proposta para comparar',
          mensagem: `${fornecedor005.nomeComercial} enviou uma proposta detalhada para a decoração do seu casamento.`,
          link: `/organizador/eventos/${eventoCasamento.id}/comparar`,
          lidaEm: new Date(),
          criadoEm: new Date(Date.now() - 21 * 3600 * 1000),
        },
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.CONTRATACAO_CANCELADA,
          titulo: 'Contratação cancelada',
          mensagem: `${fornecedor003.nomeComercial} cancelou a contratação de sonorização. O valor foi integralmente estornado.`,
          link: `/app/pedidos/${solicitacaoCancelada.id}`,
          lidaEm: new Date(),
          criadoEm: new Date(Date.now() - 2 * 24 * 3600 * 1000),
        },
        {
          usuarioId: marina.id,
          tipo: TipoNotificacao.LEMBRETE_EVENTO,
          titulo: 'Faltam 150 dias!',
          mensagem: 'O Casamento Marina & Gustavo está chegando. Continue acompanhando tarefas e cronograma.',
          link: `/organizador/eventos/${eventoCasamento.id}`,
          lidaEm: new Date(),
          criadoEm: new Date(Date.now() - 3 * 24 * 3600 * 1000),
        },
      ],
    });

    // Notificações para Fornecedor001
    await prisma.notificacao.createMany({
      data: [
        {
          usuarioId: fornecedor001.usuarioId,
          tipo: TipoNotificacao.CONTRATO_ACEITO,
          titulo: 'Contrato aguardando seu aceite',
          mensagem: 'Marina Alves aceitou eletronicamente o contrato do Casamento Marina & Gustavo. Registre seu aceite para concluir a celebração.',
          link: `/fornecedor/contratacoes/${contratacaoContrato.id}`,
          lidaEm: null, // NÃO LIDA (badge ativo!)
          criadoEm: new Date(Date.now() - 1 * 3600 * 1000),
        },
        {
          usuarioId: fornecedor001.usuarioId,
          tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
          titulo: 'Nova solicitação de orçamento',
          mensagem: 'Carlos Mendonça solicitou orçamento de buffet para a Formatura Engenharia UFMG 2027.',
          link: `/fornecedor/solicitacoes/${solicitacaoCarlosForn1.id}`,
          lidaEm: null, // NÃO LIDA (badge ativo!)
          criadoEm: new Date(Date.now() - 25 * 60 * 1000),
        },
        {
          usuarioId: fornecedor001.usuarioId,
          tipo: TipoNotificacao.SINAL_PAGO,
          titulo: 'Sinal recebido em custódia',
          mensagem: 'Sinal de R$ 6.600,00 pago por Marina Alves via Pix. O valor está garantido até a realização do serviço.',
          link: `/fornecedor/contratacoes/${contratacaoContrato.id}`,
          lidaEm: new Date(),
          criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
        },
        {
          usuarioId: fornecedor001.usuarioId,
          tipo: TipoNotificacao.VERIFICACAO_APROVADA,
          titulo: 'Selo Verificado Ativo',
          mensagem: 'Seu perfil foi analisado e aprovado com sucesso pela equipe de moderação do Combina.',
          link: '/fornecedor/perfil',
          lidaEm: new Date(),
          criadoEm: new Date(Date.now() - 10 * 24 * 3600 * 1000),
        },
        {
          usuarioId: fornecedor001.usuarioId,
          tipo: TipoNotificacao.AVALIACAO_RECEBIDA,
          titulo: 'Nova avaliação 5 estrelas',
          mensagem: 'Você recebeu uma avaliação excelente de Carlos Mendonça pelo serviço no Coquetel Inovação Tech.',
          link: '/fornecedor/avaliacoes',
          lidaEm: new Date(),
          criadoEm: new Date(Date.now() - 43 * 24 * 3600 * 1000),
        },
      ],
    });

    // 11. Admin e Fila de Moderação: Denúncias Abertas e Verificações Pendentes
    console.log('Criando denúncias abertas para a fila de moderação do admin...');

    // 11.1 Denúncia de Perfil de Fornecedor
    await prisma.denuncia.create({
      data: {
        denuncianteId: marina.id,
        alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
        alvoId: perfisFornecedorCriados[19].id, // Fornecedor 020
        motivo: MotivoDenuncia.SPAM,
        descricao: 'Fornecedor inseriu links de WhatsApp e contas bancárias diretamente no texto de apresentação da loja para contornar a plataforma.',
        status: StatusDenuncia.ABERTA,
        criadoEm: new Date(Date.now() - 4 * 3600 * 1000),
      },
    });

    // 11.2 Denúncia de Avaliação
    const avaliacaoDenunciada = await prisma.avaliacao.findFirst({
      where: { contratacaoId: contratacaoPassadaMarina.id, autor: PapelAvaliacao.ORGANIZADOR },
    });

    if (avaliacaoDenunciada) {
      await prisma.denuncia.create({
        data: {
          denuncianteId: fornecedor003.usuarioId,
          alvo: AlvoDenuncia.AVALIACAO,
          alvoId: avaliacaoDenunciada.id,
          motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
          descricao: 'Avaliação contestada por uso de termos ofensivos e inverídicos em relação à conduta da equipe técnica.',
          status: StatusDenuncia.ABERTA,
          criadoEm: new Date(Date.now() - 8 * 3600 * 1000),
        },
      });
    }

    // 11.3 Denúncia de Mensagem
    const mensagemDenunciada = await prisma.mensagem.findFirst({
      where: { solicitacaoId: solicitacaoFoto.id },
    });

    if (mensagemDenunciada) {
      await prisma.denuncia.create({
        data: {
          denuncianteId: carlos.id,
          alvo: AlvoDenuncia.MENSAGEM,
          alvoId: mensagemDenunciada.id,
          motivo: MotivoDenuncia.FRAUDE,
          descricao: 'Usuário tentou solicitar pagamento de taxa extra diretamente via chave Pix pessoal externa.',
          status: StatusDenuncia.ABERTA,
          criadoEm: new Date(Date.now() - 12 * 3600 * 1000),
        },
      });
    }

    // 12. Carga do Combina Agora
    await popularCombinaAgora(prisma, senhaSeed);

    console.log('\n======================================================');
    console.log('  CARGA DE DEMONSTRAÇÃO DO VÍDEO CONCLUÍDA COM SUCESSO');
    console.log('======================================================');
    console.log(`Total de usuários criados: ${TOTAL_FORNECEDORES + 4}`);
    console.log(`  - Administradores: 1 (${adminUser.email})`);
    console.log(`  - Organizadores: 3 (${marina.email}, ${carlos.email}, ${juliana.email})`);
    console.log(`  - Fornecedores: ${TOTAL_FORNECEDORES}`);
    console.log(`      * Aprovados: 95`);
    console.log(`      * Pendentes de aprovação: 5 (fornecedores 096 a 100)`);
    console.log(`      * Suspensos: 2 (fornecedores 101 e 102)`);
    console.log(`      * Verificados (com selo): 15 (fornecedores 001 a 015)`);
    console.log(`      * Verificações pendentes na moderação: 2 (fornecedores 016 e 017)`);
    console.log('\nCenários prontos para o roteiro do vídeo:');
    console.log('  1. Comparador de Propostas:');
    console.log(`     - Evento: "${eventoCasamento.nome}" (ID: ${eventoCasamento.id})`);
    console.log('     - 3 propostas ABERTAS de fornecedores diferentes com itens inclusos detalhados.');
    console.log('  2. Contrato Eletrônico & Sinal:');
    console.log(`     - Contratação ID: ${contratacaoContrato.id}`);
    console.log(`     - Contrato: ${numeroContrato}`);
    console.log('     - Sinal de R$ 6.600,00 pago via Pix em custódia.');
    console.log('     - Aceite da organizadora registrado; pendente de aceite pelo fornecedor001.');
    console.log('  3. Painel de Métricas & Agenda do Fornecedor001:');
    console.log('     - 90 dias de visitas/visualizações com curva realista.');
    console.log('     - Responde rápido ativo (mediana de resposta ~20 minutos).');
    console.log('     - 3 pacotes detalhados configurados.');
    console.log('     - 1 bloqueio de agenda por contratação + 2 bloqueios manuais.');
    console.log('     - 3 avaliações bilaterais 5 estrelas com comentários e respostas públicas.');
    console.log('  4. Conversas e Notificações:');
    console.log('     - Mensagens recentes entre Marina e Chef Ricardo com selo de não lidas.');
    console.log('     - Nova solicitação e mensagem não lida de Carlos Mendonça para o fornecedor001.');
    console.log('     - Conversa arquivada da Marina para demonstração de filtros.');
    console.log('  5. Fila de Moderação do Admin:');
    console.log('     - 3 denúncias ABERTAS (perfil, avaliação, mensagem).');
    console.log('     - 2 verificações PENDENTES aguardando aprovação (fornecedores 016 e 017).');
    console.log('\nCredenciais de acesso (senha: SEED_SENHA):');
    console.log(`  Admin:        admin${SUFIXO_EMAIL}`);
    console.log(`  Organizadora: marina.alves${SUFIXO_EMAIL}`);
    console.log(`  Organizador:  carlos.mendonca${SUFIXO_EMAIL}`);
    console.log(`  Organizador:  juliana.costa${SUFIXO_EMAIL}`);
    console.log(`  Fornecedor:   fornecedor001${SUFIXO_EMAIL} (São Paulo / Buffet)`);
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
