import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import {
  AlvoDenuncia,
  CategoriaAgora,
  FormaPagamento,
  ModoPagamento,
  ModoPedidoAgora,
  MotivoDenuncia,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusEvento,
  StatusPagamento,
  StatusPedidoAgora,
  StatusProposta,
  StatusSolicitacao,
  StatusTarefa,
  TipoItemAgora,
  TipoNotificacao,
  TipoPagamento,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { gerarHashSenha } from '../../../shared/utils/senha';
import { normalizarNomeBusca } from '../../localidades/utils/localizacao.util';
import { LoginDemoDto } from '../dto/login-demo.dto';
import {
  PapelDemo,
  SolicitarTokenDemoDto,
} from '../dto/solicitar-token-demo.dto';

export const CONTAS_DEMO = {
  organizador: {
    email: 'marina.alves@exemplo.combina.dev',
    nome: 'Marina Alves',
    perfil: PerfilUsuario.ORGANIZADOR,
  },
  fornecedor: {
    email: 'fornecedor001@exemplo.combina.dev',
    nome: 'Atelier Buffet & Gastronomia',
    perfil: PerfilUsuario.FORNECEDOR,
  },
  admin: {
    email: 'admin@exemplo.combina.dev',
    nome: 'Admin Combina',
    perfil: PerfilUsuario.ADMIN,
  },
} as const;

interface TokenDemoItem {
  token: string;
  usuarioId: string;
  papel: PapelDemo;
  expiraEm: number;
  usado: boolean;
}

@Injectable()
export class DemoService {
  private readonly logger = new Logger(DemoService.name);
  private tokens = new Map<string, TokenDemoItem>();
  private montandoCenarioPromise: Promise<{
    ok: boolean;
    mensagem: string;
    cenario: {
      organizadorId: string;
      eventoId: string;
      propostasCompararQtd: number;
      contratacaoId: string;
      grupoAgoraId: string;
      fornecedorAgoraId: string;
      adminAtencaoItensQtd: number;
    };
  }> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Garante que a rota só responde fora de produção e com DEMO_HABILITADA=1.
   * Em produção, responde 404 (NotFoundException).
   */
  exigirDemoHabilitada(): void {
    const isProd = process.env.NODE_ENV === 'production';
    const habilitada = process.env.DEMO_HABILITADA === '1';

    if (isProd || !habilitada) {
      throw new NotFoundException(
        'A funcionalidade de demonstração não está disponível neste ambiente.',
      );
    }
  }

  isDemoHabilitada(): boolean {
    return (
      process.env.NODE_ENV !== 'production' &&
      process.env.DEMO_HABILITADA === '1'
    );
  }

  /**
   * Gera um token de uso único (one-time token) com validade de 60 segundos
   * exclusivamente para contas de demonstração.
   */
  async solicitarToken(dto: SolicitarTokenDemoDto): Promise<{
    token: string;
    expiraEmSegundos: number;
    papel: PapelDemo;
    usuario: {
      id: string;
      nome: string;
      email: string;
      perfil: string;
    };
  }> {
    this.exigirDemoHabilitada();

    let papelEscolhido: PapelDemo;
    let emailAlvo: string;

    if (dto.papel) {
      papelEscolhido = dto.papel;
      emailAlvo = CONTAS_DEMO[dto.papel].email;
    } else if (dto.email) {
      const emailNormalizado = dto.email.trim().toLowerCase();
      if (emailNormalizado === CONTAS_DEMO.organizador.email) {
        papelEscolhido = 'organizador';
      } else if (emailNormalizado === CONTAS_DEMO.fornecedor.email) {
        papelEscolhido = 'fornecedor';
      } else if (emailNormalizado === CONTAS_DEMO.admin.email) {
        papelEscolhido = 'admin';
      } else {
        throw new ForbiddenException(
          'Apenas contas de demonstração podem gerar token de acesso rápido.',
        );
      }
      emailAlvo = emailNormalizado;
    } else {
      throw new BadRequestException('Informe o papel ou e-mail da conta de demonstração.');
    }

    let usuario = await this.prisma.usuario.findUnique({
      where: { email: emailAlvo },
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        bloqueadoEm: true,
      },
    });

    if (!usuario) {
      // Se as contas de demonstração ainda não foram provisionadas, monta o cenário automaticamente
      await this.montarCenario();
      usuario = await this.prisma.usuario.findUnique({
        where: { email: emailAlvo },
        select: {
          id: true,
          nome: true,
          email: true,
          perfil: true,
          bloqueadoEm: true,
        },
      });
    }

    if (!usuario) {
      throw new NotFoundException(
        `Conta de demonstração '${emailAlvo}' não encontrada.`,
      );
    }

    if (usuario.bloqueadoEm) {
      throw new ForbiddenException('Esta conta de demonstração está bloqueada.');
    }

    // Gera token de uso único criptograficamente seguro (64 caracteres hex)
    const token = randomBytes(32).toString('hex');
    const agora = Date.now();
    const expiraEm = agora + 60 * 1000; // 60 segundos

    // Limpa tokens expirados do mapa
    this.limparTokensExpirados();

    this.tokens.set(token, {
      token,
      usuarioId: usuario.id,
      papel: papelEscolhido,
      expiraEm,
      usado: false,
    });

    return {
      token,
      expiraEmSegundos: 60,
      papel: papelEscolhido,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
      },
    };
  }

  /**
   * Consome o token de uso único e retorna a sessão do usuário com JWT válido.
   */
  async loginComToken(dto: LoginDemoDto): Promise<{
    accessToken: string;
    usuario: {
      id: string;
      nome: string;
      email: string;
      perfil: string;
      fotoUrl?: string;
    };
  }> {
    this.exigirDemoHabilitada();

    const item = this.tokens.get(dto.token);

    if (!item) {
      throw new UnauthorizedException('Token de acesso demo inválido ou não encontrado.');
    }

    if (item.usado) {
      throw new UnauthorizedException('Token de acesso demo já foi utilizado (uso único).');
    }

    if (Date.now() > item.expiraEm) {
      this.tokens.delete(dto.token);
      throw new UnauthorizedException('Token de acesso demo expirou (validade de 60 segundos).');
    }

    // Marca como usado imediatamente (evita reutilização concorrente)
    item.usado = true;
    this.tokens.set(dto.token, item);

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: item.usuarioId },
    });

    if (!usuario || usuario.bloqueadoEm) {
      throw new UnauthorizedException('Usuário inválido ou bloqueado.');
    }

    // Cria registro de SessãoUsuario para permitir encerramento e rastreabilidade
    const sessao = await this.prisma.sessaoUsuario.create({
      data: {
        usuarioId: usuario.id,
        dispositivo: 'Modo Demonstração (1 clique)',
        ipMascarado: '127.0.0.1',
      },
      select: { id: true },
    });

    const accessToken = await this.jwt.signAsync({
      sub: usuario.id,
      perfil: usuario.perfil,
      v: usuario.versaoSessao,
      sid: sessao.id,
    });

    return {
      accessToken,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
        fotoUrl: usuario.fotoUrl ?? undefined,
      },
    };
  }

  /**
   * Monta o cenário completo de demonstração de forma idempotente:
   * 1. Organizador Marina Alves com evento de aniversário, 3 propostas para comparar,
   *    1 contratação com sinal pago simulado, cronograma e tarefas;
   * 2. Fornecedores do Agora abertos em modo demo que aceitam sozinhos;
   * 3. Um grupo da galera com 3 opções e 3 votos computados;
   * 4. Fornecedor com pedidos na fila (AGUARDANDO e PREPARANDO);
   * 5. Admin com itens na caixa "Precisa da sua atenção".
   */
  async montarCenario(): Promise<{
    ok: boolean;
    mensagem: string;
    cenario: {
      organizadorId: string;
      eventoId: string;
      propostasCompararQtd: number;
      contratacaoId: string;
      grupoAgoraId: string;
      fornecedorAgoraId: string;
      adminAtencaoItensQtd: number;
    };
  }> {
    this.exigirDemoHabilitada();

    if (this.montandoCenarioPromise) {
      this.logger.log('Montagem de cenário já em andamento por outra requisição simultânea, aguardando...');
      return this.montandoCenarioPromise;
    }

    this.montandoCenarioPromise = this.executarMontarCenario().finally(() => {
      this.montandoCenarioPromise = null;
    });

    return this.montandoCenarioPromise;
  }

  private async executarMontarCenario(): Promise<{
    ok: boolean;
    mensagem: string;
    cenario: {
      organizadorId: string;
      eventoId: string;
      propostasCompararQtd: number;
      contratacaoId: string;
      grupoAgoraId: string;
      fornecedorAgoraId: string;
      adminAtencaoItensQtd: number;
    };
  }> {
    this.logger.log('Montando cenário de demonstração em 1 clique...');

    const senhaPadrao = process.env.SEED_SENHA || 'SenhaForteSeed123!';
    const senhaHash = await gerarHashSenha(senhaPadrao);

    // 1. Garante Município de São Paulo e Bairros
    const SP_IBGE = 3550308;
    await this.prisma.municipio.upsert({
      where: { codigoIbge: SP_IBGE },
      update: {},
      create: {
        codigoIbge: SP_IBGE,
        nome: 'São Paulo',
        nomeBusca: 'sao paulo',
        uf: 'SP',
        latitude: new Prisma.Decimal(-23.5505),
        longitude: new Prisma.Decimal(-46.6333),
      },
    });

    const bairrosDef = [
      { nome: 'Pinheiros', lat: -23.5615, lon: -46.6908 },
      { nome: 'Itaim Bibi', lat: -23.5855, lon: -46.6802 },
      { nome: 'Vila Madalena', lat: -23.5489, lon: -46.6953 },
      { nome: 'Jardins', lat: -23.5673, lon: -46.6698 },
      { nome: 'Santa Cecília', lat: -23.5358, lon: -46.6542 },
    ];

    const mapaBairros = new Map<string, string>();
    for (const b of bairrosDef) {
      const bairro = await this.prisma.bairro.upsert({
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
        },
      });
      mapaBairros.set(b.nome, bairro.id);
    }

    const bairroPinheirosId = mapaBairros.get('Pinheiros')!;
    const bairroJardinsId = mapaBairros.get('Jardins')!;

    // 2. Garante Usuários Principais
    const admin = await this.prisma.usuario.upsert({
      where: { email: CONTAS_DEMO.admin.email },
      update: { nome: CONTAS_DEMO.admin.nome, perfil: PerfilUsuario.ADMIN },
      create: {
        nome: CONTAS_DEMO.admin.nome,
        email: CONTAS_DEMO.admin.email,
        senhaHash,
        perfil: PerfilUsuario.ADMIN,
        aceiteTermosVersao: '1.0',
        aceiteTermosEm: new Date(),
      },
    });

    const marina = await this.prisma.usuario.upsert({
      where: { email: CONTAS_DEMO.organizador.email },
      update: { nome: CONTAS_DEMO.organizador.nome, perfil: PerfilUsuario.ORGANIZADOR },
      create: {
        nome: CONTAS_DEMO.organizador.nome,
        email: CONTAS_DEMO.organizador.email,
        senhaHash,
        perfil: PerfilUsuario.ORGANIZADOR,
        telefone: '(11) 98765-4321',
        aceiteTermosVersao: '1.0',
        aceiteTermosEm: new Date(),
      },
    });

    const usuarioForn1 = await this.prisma.usuario.upsert({
      where: { email: CONTAS_DEMO.fornecedor.email },
      update: { nome: 'Chef Ricardo Oliveira', perfil: PerfilUsuario.FORNECEDOR },
      create: {
        nome: 'Chef Ricardo Oliveira',
        email: CONTAS_DEMO.fornecedor.email,
        senhaHash,
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
        aceiteTermosEm: new Date(),
      },
    });

    // Perfil Fornecedor 001 (Atelier Buffet)
    const perfilForn1 = await this.prisma.perfilFornecedor.upsert({
      where: { usuarioId: usuarioForn1.id },
      update: {
        nomeComercial: CONTAS_DEMO.fornecedor.nome,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        verificado: true,
        demo: true,
      },
      create: {
        usuarioId: usuarioForn1.id,
        nomeComercial: CONTAS_DEMO.fornecedor.nome,
        descricao: 'Alta gastronomia contemporânea para casamentos, aniversários e eventos corporativos.',
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        verificado: true,
        municipioId: SP_IBGE,
        bairroId: bairroPinheirosId,
        demo: true,
      },
    });

    // Cria Fornecedores 002 e 003 para o comparador de propostas
    const usuarioForn2 = await this.prisma.usuario.upsert({
      where: { email: 'fornecedor002@exemplo.combina.dev' },
      update: { perfil: PerfilUsuario.FORNECEDOR },
      create: {
        nome: 'Paula Flores & Design',
        email: 'fornecedor002@exemplo.combina.dev',
        senhaHash,
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
        aceiteTermosEm: new Date(),
      },
    });

    const perfilForn2 = await this.prisma.perfilFornecedor.upsert({
      where: { usuarioId: usuarioForn2.id },
      update: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
      create: {
        usuarioId: usuarioForn2.id,
        nomeComercial: 'Arte & Flor Decorações',
        descricao: 'Projetos florais, iluminação cênica e design botânico exclusivo.',
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        verificado: true,
        municipioId: SP_IBGE,
        bairroId: bairroJardinsId,
        demo: false,
      },
    });

    const usuarioForn3 = await this.prisma.usuario.upsert({
      where: { email: 'fornecedor003@exemplo.combina.dev' },
      update: { perfil: PerfilUsuario.FORNECEDOR },
      create: {
        nome: 'Lucas Som & Acústica',
        email: 'fornecedor003@exemplo.combina.dev',
        senhaHash,
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
        aceiteTermosEm: new Date(),
      },
    });

    const perfilForn3 = await this.prisma.perfilFornecedor.upsert({
      where: { usuarioId: usuarioForn3.id },
      update: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
      create: {
        usuarioId: usuarioForn3.id,
        nomeComercial: 'Vibração Sonora & DJ',
        descricao: 'Sonorização profissional, DJs open format e iluminação de pista animada.',
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        verificado: true,
        municipioId: SP_IBGE,
        bairroId: bairroPinheirosId,
        demo: false,
      },
    });

    // 3. Evento de Aniversário da Organizadora Marina Alves
    // Limpa apenas o evento de demo anterior (nome exato) para não apagar o evento passado do seed-demo ("Aniversário 30 Anos Marina")
    const eventosAnteriores = await this.prisma.evento.findMany({
      where: {
        organizadorId: marina.id,
        nome: 'Aniversário 30 Anos da Marina',
      },
      select: { id: true },
    });

    for (const ev of eventosAnteriores) {
      await this.prisma.pagamento.deleteMany({ where: { contratacao: { eventoId: ev.id } } });
      await this.prisma.contratacao.deleteMany({ where: { eventoId: ev.id } });
      await this.prisma.proposta.deleteMany({ where: { solicitacao: { eventoId: ev.id } } });
      await this.prisma.solicitacao.deleteMany({ where: { eventoId: ev.id } });
      await this.prisma.tarefa.deleteMany({ where: { eventoId: ev.id } });
      await this.prisma.itemCronograma.deleteMany({ where: { eventoId: ev.id } });
      await this.prisma.evento.delete({ where: { id: ev.id } });
    }

    const dataAniversario = new Date(Date.now() + 25 * 24 * 3600 * 1000); // Daqui a 25 dias

    const eventoAniversario = await this.prisma.evento.create({
      data: {
        organizadorId: marina.id,
        nome: 'Aniversário 30 Anos da Marina',
        descricao: 'Comemoração de 30 anos com 80 amigos e familiares. Gastronomia de primeira, decoração botânica e muita música.',
        data: dataAniversario,
        municipioId: SP_IBGE,
        cidade: 'São Paulo',
        uf: 'SP',
        endereco: 'Rua Oscar Freire, 1100 - Cerqueira César',
        convidadosEstimados: 80,
        status: StatusEvento.ATIVO,
      },
    });

    // Tarefas do evento
    await this.prisma.tarefa.createMany({
      data: [
        {
          eventoId: eventoAniversario.id,
          titulo: 'Degustação e fechamento do cardápio volante com Chef Ricardo',
          status: StatusTarefa.CONCLUIDA,
        },
        {
          eventoId: eventoAniversario.id,
          titulo: 'Comparar propostas de decoração e projeto floral das mesas',
          status: StatusTarefa.EM_ANDAMENTO,
        },
        {
          eventoId: eventoAniversario.id,
          titulo: 'Alinhar playlist do DJ e iluminação da pista de dança',
          status: StatusTarefa.PENDENTE,
        },
      ],
    });

    // Cronograma do evento
    const horaInicio = new Date(dataAniversario);
    horaInicio.setHours(19, 0, 0, 0);
    const horaJantar = new Date(dataAniversario);
    horaJantar.setHours(20, 30, 0, 0);
    const horaBolo = new Date(dataAniversario);
    horaBolo.setHours(22, 0, 0, 0);

    await this.prisma.itemCronograma.createMany({
      data: [
        {
          eventoId: eventoAniversario.id,
          inicio: horaInicio,
          atividade: 'Recepção dos convidados e coquetel de boas-vindas',
          local: 'Lounge da entrada',
        },
        {
          eventoId: eventoAniversario.id,
          inicio: horaJantar,
          atividade: 'Estações gastronômicas ao vivo e finger foods',
          local: 'Salão principal',
        },
        {
          eventoId: eventoAniversario.id,
          inicio: horaBolo,
          atividade: 'Parabéns, brinde com espumante e corte do bolo',
          local: 'Mesa de doces',
        },
      ],
    });

    // 4. Propostas para Comparar (3 propostas recebidas de fornecedores diferentes)
    // Proposta 1: Fornecedor 001 (Buffet - já contratado com sinal pago simulado!)
    const solForn1 = await this.prisma.solicitacao.create({
      data: {
        eventoId: eventoAniversario.id,
        perfilFornecedorId: perfilForn1.id,
        mensagem: 'Orçamento para buffet volante completo de aniversário (80 pessoas).',
        status: StatusSolicitacao.CONTRATADA,
        criadoEm: new Date(Date.now() - 3 * 24 * 3600 * 1000),
      },
    });

    const propForn1 = await this.prisma.proposta.create({
      data: {
        solicitacaoId: solForn1.id,
        valor: 9600,
        percentualSinal: 40,
        valorSinal: 3840,
        saldoRestante: 5760,
        descricao: 'Buffet Contemporâneo Completo com estações quentes ao vivo, canapés e sobremesas finas.',
        validaAte: dataAniversario,
        status: StatusProposta.ACEITA,
        criadoEm: new Date(Date.now() - 2.8 * 24 * 3600 * 1000),
      },
    });

    // 1 Contratação com Sinal "Pago" (simulado)
    const contratacaoAtiva = await this.prisma.contratacao.create({
      data: {
        eventoId: eventoAniversario.id,
        perfilFornecedorId: perfilForn1.id,
        propostaId: propForn1.id,
        valor: 9600,
        percentualSinal: 40,
        valorSinal: 3840,
        saldoRestante: 5760,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(Date.now() - 2 * 24 * 3600 * 1000),
        reciboSinal: `RC-${propForn1.id.slice(0, 8).toUpperCase()}`,
        criadoEm: new Date(Date.now() - 2 * 24 * 3600 * 1000),
      },
    });

    await this.prisma.pagamento.create({
      data: {
        contratacaoId: contratacaoAtiva.id,
        tipo: TipoPagamento.PAGAMENTO,
        valor: 3840,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
        recibo: `RC-${contratacaoAtiva.id.slice(0, 8).toUpperCase()}`,
        criadoEm: new Date(Date.now() - 2 * 24 * 3600 * 1000),
      },
    });

    // Proposta 2: Fornecedor 002 (Decoração - aberta para comparar)
    const solForn2 = await this.prisma.solicitacao.create({
      data: {
        eventoId: eventoAniversario.id,
        perfilFornecedorId: perfilForn2.id,
        mensagem: 'Orçamento para projeto floral e cenografia botânica moderna.',
        status: StatusSolicitacao.RESPONDIDA,
        criadoEm: new Date(Date.now() - 24 * 3600 * 1000),
      },
    });

    await this.prisma.proposta.create({
      data: {
        solicitacaoId: solForn2.id,
        valor: 4800,
        percentualSinal: 30,
        valorSinal: 1440,
        saldoRestante: 3360,
        descricao: 'Design floral com folhagens nobres tropicais, arranjos de mesa e iluminação com velas.',
        validaAte: dataAniversario,
        status: StatusProposta.ENVIADA,
        criadoEm: new Date(Date.now() - 20 * 3600 * 1000),
      },
    });

    // Proposta 3: Fornecedor 003 (Música / DJ - aberta para comparar)
    const solForn3 = await this.prisma.solicitacao.create({
      data: {
        eventoId: eventoAniversario.id,
        perfilFornecedorId: perfilForn3.id,
        mensagem: 'Orçamento para sonorização, microfones sem fio e DJ para 5 horas de festa.',
        status: StatusSolicitacao.RESPONDIDA,
        criadoEm: new Date(Date.now() - 22 * 3600 * 1000),
      },
    });

    await this.prisma.proposta.create({
      data: {
        solicitacaoId: solForn3.id,
        valor: 3500,
        percentualSinal: 50,
        valorSinal: 1750,
        saldoRestante: 1750,
        descricao: 'DJ completo open format, par de caixas RCF ativas, subwoofer e iluminação robotizada.',
        validaAte: dataAniversario,
        status: StatusProposta.ENVIADA,
        criadoEm: new Date(Date.now() - 18 * 3600 * 1000),
      },
    });

    // 5. Fornecedores do Combina Agora Abertos em Modo Demo
    // Cria ou atualiza a Pizzaria Demo do Agora
    const usuarioPizza = await this.prisma.usuario.upsert({
      where: { email: 'agora.pizza@exemplo.com' },
      update: { perfil: PerfilUsuario.FORNECEDOR },
      create: {
        nome: 'Giovanni Napolitano',
        email: 'agora.pizza@exemplo.com',
        senhaHash,
        perfil: PerfilUsuario.FORNECEDOR,
      },
    });

    const perfilPizza = await this.prisma.perfilFornecedor.upsert({
      where: { usuarioId: usuarioPizza.id },
      update: {
        nomeComercial: 'Pizzaria Napolitana Express (Demo)',
        demo: true,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
      create: {
        usuarioId: usuarioPizza.id,
        nomeComercial: 'Pizzaria Napolitana Express (Demo)',
        descricao: 'Pizzas artesanais italianas de fermentação natural assadas em forno à lenha.',
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        municipioId: SP_IBGE,
        bairroId: bairroPinheirosId,
        demo: true,
      },
    });

    const hojeAbertoAte = new Date();
    hojeAbertoAte.setHours(23, 59, 59, 999);

    await this.prisma.disponibilidadeAgora.upsert({
      where: { perfilFornecedorId: perfilPizza.id },
      update: {
        aberto: true,
        abertoAte: hojeAbertoAte,
        entrega: true,
        retirada: true,
        raioKm: 15,
        capacidadePedidosSimultaneos: 12,
        taxaEntrega: new Prisma.Decimal(8.0),
        pedidoMinimo: new Prisma.Decimal(30.0),
      },
      create: {
        perfilFornecedorId: perfilPizza.id,
        aberto: true,
        abertoAte: hojeAbertoAte,
        entrega: true,
        retirada: true,
        raioKm: 15,
        capacidadePedidosSimultaneos: 12,
        taxaEntrega: new Prisma.Decimal(8.0),
        pedidoMinimo: new Prisma.Decimal(30.0),
      },
    });

    // Itens da Pizzaria
    let itemPizza1 = await this.prisma.itemAgora.findFirst({
      where: { perfilFornecedorId: perfilPizza.id, nome: 'Pizza Margherita DOC' },
    });
    if (!itemPizza1) {
      itemPizza1 = await this.prisma.itemAgora.create({
        data: {
          perfilFornecedorId: perfilPizza.id,
          nome: 'Pizza Margherita DOC',
          descricao: 'Molho San Marzano, mozzarella di bufala campana, manjericão fresco e azeite extravirgem.',
          preco: new Prisma.Decimal(62.0),
          unidade: 'pizza grande 8 fatias',
          tempoPreparoMin: 20,
          categoria: CategoriaAgora.COMIDA,
          tipo: TipoItemAgora.PRODUTO,
          ativo: true,
        },
      });
    }

    let itemPizza2 = await this.prisma.itemAgora.findFirst({
      where: { perfilFornecedorId: perfilPizza.id, nome: 'Pizza Burrata & Parma' },
    });
    if (!itemPizza2) {
      itemPizza2 = await this.prisma.itemAgora.create({
        data: {
          perfilFornecedorId: perfilPizza.id,
          nome: 'Pizza Burrata & Parma',
          descricao: 'Base branca, mozzarella fior di latte, presunto cru di Parma 18 meses e burrata cremosa.',
          preco: new Prisma.Decimal(78.0),
          unidade: 'pizza grande 8 fatias',
          tempoPreparoMin: 22,
          categoria: CategoriaAgora.COMIDA,
          tipo: TipoItemAgora.PRODUTO,
          ativo: true,
        },
      });
    }

    // 6. Fornecedor com Pedidos na Fila (AGUARDANDO e PREPARANDO)
    // Limpa pedidos antigos desse fornecedor na fila para manter estado fresco
    await this.prisma.historicoPedidoAgora.deleteMany({
      where: { pedido: { perfilFornecedorId: perfilPizza.id, status: { in: [StatusPedidoAgora.AGUARDANDO, StatusPedidoAgora.PREPARANDO] } } },
    });
    await this.prisma.itemPedidoAgora.deleteMany({
      where: { pedido: { perfilFornecedorId: perfilPizza.id, status: { in: [StatusPedidoAgora.AGUARDANDO, StatusPedidoAgora.PREPARANDO] } } },
    });
    await this.prisma.pedidoAgora.deleteMany({
      where: { perfilFornecedorId: perfilPizza.id, status: { in: [StatusPedidoAgora.AGUARDANDO, StatusPedidoAgora.PREPARANDO] } },
    });

    // Pedido 1: AGUARDANDO
    await this.prisma.pedidoAgora.create({
      data: {
        clienteId: marina.id,
        perfilFornecedorId: perfilPizza.id,
        modo: ModoPedidoAgora.ENTREGA,
        status: StatusPedidoAgora.AGUARDANDO,
        endereco: 'Rua Bela Cintra, 1400 - Consolação, São Paulo - SP',
        bairroId: bairroPinheirosId,
        municipioId: SP_IBGE,
        horarioDesejado: 'agora',
        numeroPessoas: 4,
        observacao: 'Massa bem fininha por favor!',
        subtotal: new Prisma.Decimal(62.0),
        taxaEntrega: new Prisma.Decimal(8.0),
        total: new Prisma.Decimal(70.0),
        criadoEm: new Date(Date.now() - 2 * 60 * 1000), // há 2 minutos
        itens: {
          create: {
            itemAgoraId: itemPizza1.id,
            nome: itemPizza1.nome,
            quantidade: 1,
            precoUnitario: itemPizza1.preco,
            subtotal: new Prisma.Decimal(62.0),
          },
        },
        historico: {
          create: {
            statusNovo: StatusPedidoAgora.AGUARDANDO,
            autorDescricao: 'CLIENTE',
          },
        },
      },
    });

    // Pedido 2: PREPARANDO
    await this.prisma.pedidoAgora.create({
      data: {
        clienteId: marina.id,
        perfilFornecedorId: perfilPizza.id,
        modo: ModoPedidoAgora.ENTREGA,
        status: StatusPedidoAgora.PREPARANDO,
        endereco: 'Av. Brigadeiro Faria Lima, 2200 - Pinheiros, São Paulo - SP',
        bairroId: bairroPinheirosId,
        municipioId: SP_IBGE,
        horarioDesejado: 'agora',
        numeroPessoas: 6,
        subtotal: new Prisma.Decimal(140.0),
        taxaEntrega: new Prisma.Decimal(8.0),
        total: new Prisma.Decimal(148.0),
        criadoEm: new Date(Date.now() - 12 * 60 * 1000), // há 12 minutos
        itens: {
          create: [
            {
              itemAgoraId: itemPizza1.id,
              nome: itemPizza1.nome,
              quantidade: 1,
              precoUnitario: itemPizza1.preco,
              subtotal: new Prisma.Decimal(62.0),
            },
            {
              itemAgoraId: itemPizza2.id,
              nome: itemPizza2.nome,
              quantidade: 1,
              precoUnitario: itemPizza2.preco,
              subtotal: new Prisma.Decimal(78.0),
            },
          ],
        },
        historico: {
          createMany: {
            data: [
              {
                statusNovo: StatusPedidoAgora.AGUARDANDO,
                autorDescricao: 'CLIENTE',
                criadoEm: new Date(Date.now() - 12 * 60 * 1000),
              },
              {
                statusAnterior: StatusPedidoAgora.AGUARDANDO,
                statusNovo: StatusPedidoAgora.PREPARANDO,
                autorDescricao: 'FORNECEDOR',
                criadoEm: new Date(Date.now() - 8 * 60 * 1000),
              },
            ],
          },
        },
      },
    });

    // 7. Grupo da Galera com 3 Votos
    // Limpa grupos anteriores da Marina para idempotência
    const gruposAnteriores = await this.prisma.grupoAgora.findMany({
      where: { organizadorId: marina.id },
      select: { id: true },
    });

    for (const g of gruposAnteriores) {
      await this.prisma.participanteGrupoAgora.deleteMany({ where: { grupoId: g.id } });
      await this.prisma.opcaoGrupoAgora.deleteMany({ where: { grupoId: g.id } });
      await this.prisma.grupoAgora.delete({ where: { id: g.id } });
    }

    const codigoGrupo = `demo-galera-${randomBytes(8).toString('hex')}`;

    const grupoGalera = await this.prisma.grupoAgora.create({
      data: {
        organizadorId: marina.id,
        titulo: 'Votação do Cardápio — Aniversário da Marina',
        codigo: codigoGrupo,
        prazoVotacaoMin: 60,
        expiraEm: new Date(Date.now() + 48 * 3600 * 1000),
        limitePorPessoa: new Prisma.Decimal(70.0),
        empresa: false,
        criadoEm: new Date(Date.now() - 3 * 3600 * 1000),
      },
    });

    // Opções do grupo (vinculadas aos fornecedores)
    const opc1 = await this.prisma.opcaoGrupoAgora.create({
      data: {
        grupoId: grupoGalera.id,
        perfilFornecedorId: perfilPizza.id,
      },
    });

    const opc2 = await this.prisma.opcaoGrupoAgora.create({
      data: {
        grupoId: grupoGalera.id,
        perfilFornecedorId: perfilForn1.id,
      },
    });

    const opc3 = await this.prisma.opcaoGrupoAgora.create({
      data: {
        grupoId: grupoGalera.id,
        perfilFornecedorId: perfilForn3.id,
      },
    });

    // 3 Participantes com votos e presenças computados
    await this.prisma.participanteGrupoAgora.createMany({
      data: [
        {
          grupoId: grupoGalera.id,
          apelido: 'Lucas Silva',
          tokenHash: randomBytes(32).toString('hex'),
          opcaoVotadaId: opc1.id,
          presenca: 'SIM',
          preferencia: 'Sem cebola',
          valorIndividual: new Prisma.Decimal(65.0),
          criadoEm: new Date(Date.now() - 2.5 * 3600 * 1000),
        },
        {
          grupoId: grupoGalera.id,
          apelido: 'Beatriz Lima',
          tokenHash: randomBytes(32).toString('hex'),
          opcaoVotadaId: opc1.id,
          presenca: 'SIM',
          preferencia: 'Vegetariana',
          valorIndividual: new Prisma.Decimal(65.0),
          criadoEm: new Date(Date.now() - 2 * 3600 * 1000),
        },
        {
          grupoId: grupoGalera.id,
          apelido: 'Thiago Rocha',
          tokenHash: randomBytes(32).toString('hex'),
          opcaoVotadaId: opc2.id,
          presenca: 'SIM',
          preferencia: 'Bacon extra',
          valorIndividual: new Prisma.Decimal(55.0),
          criadoEm: new Date(Date.now() - 1.5 * 3600 * 1000),
        },
      ],
    });

    // 8. Admin com itens na caixa "Precisa da sua atenção"
    // Cria 1 fornecedor PENDENTE de aprovação
    const usuarioFornPendente = await this.prisma.usuario.upsert({
      where: { email: 'fornecedor.pendente@exemplo.combina.dev' },
      update: { perfil: PerfilUsuario.FORNECEDOR },
      create: {
        nome: 'Marcos Iluminação',
        email: 'fornecedor.pendente@exemplo.combina.dev',
        senhaHash,
        perfil: PerfilUsuario.FORNECEDOR,
      },
    });

    await this.prisma.perfilFornecedor.upsert({
      where: { usuarioId: usuarioFornPendente.id },
      update: {
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        verificado: false,
      },
      create: {
        usuarioId: usuarioFornPendente.id,
        nomeComercial: 'Luz & Brilho Iluminação Cênica',
        descricao: 'Iluminação para festas esperando validação cadastral da moderação.',
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        municipioId: SP_IBGE,
        bairroId: bairroPinheirosId,
      },
    });

    // Cria 1 Denúncia Aberta
    await this.prisma.denuncia.deleteMany({
      where: {
        denuncianteId: marina.id,
        motivo: MotivoDenuncia.SPAM,
      },
    });

    await this.prisma.denuncia.create({
      data: {
        denuncianteId: marina.id,
        alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
        alvoId: perfilForn3.id,
        motivo: MotivoDenuncia.SPAM,
        descricao: 'Fornecedor enviou mensagens insistentes com link de pagamento externo fora da plataforma.',
        status: StatusDenuncia.ABERTA,
        criadoEm: new Date(Date.now() - 5 * 3600 * 1000),
      },
    });

    // Notificação para o admin
    await this.prisma.notificacao.create({
      data: {
        usuarioId: admin.id,
        tipo: TipoNotificacao.OCORRENCIA_ABERTA,
        titulo: 'Nova denúncia para moderação',
        mensagem: 'Marina Alves registrou uma denúncia de SPAM contra Vibração Sonora & DJ.',
        link: '/admin/denuncias',
        criadoEm: new Date(Date.now() - 5 * 3600 * 1000),
      },
    });

    this.logger.log('✓ Cenário de demonstração montado com sucesso!');

    return {
      ok: true,
      mensagem: 'Cenário de demonstração montado com sucesso!',
      cenario: {
        organizadorId: marina.id,
        eventoId: eventoAniversario.id,
        propostasCompararQtd: 3,
        contratacaoId: contratacaoAtiva.id,
        grupoAgoraId: grupoGalera.id,
        fornecedorAgoraId: perfilPizza.id,
        adminAtencaoItensQtd: 3,
      },
    };
  }

  private limparTokensExpirados(): void {
    const agora = Date.now();
    for (const [token, item] of this.tokens.entries()) {
      if (agora > item.expiraEm || item.usado) {
        this.tokens.delete(token);
      }
    }
  }
}
