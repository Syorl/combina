import {
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AgoraSocketService } from '../socket/agora-socket.service';
import { AtualizarDivisaoDto } from './dto/atualizar-divisao.dto';
import { CriarGrupoDto } from './dto/criar-grupo.dto';
import {
  calcularDivisaoIgual,
  gerarResumoReembolso,
  type ParametrosResumoReembolso,
} from './utils/divisao-conta';
import {
  gerarCodigoConvite,
  gerarTokenParticipante,
  hashTokenParticipante,
  verificarPrazoVotacaoExpirado,
  verificarTokenParticipanteExpirado,
} from './utils/tokens-convite';

/** Teto de participantes por grupo (a entrada por link é pública). */
export const MAX_PARTICIPANTES_GRUPO = 100;

@Injectable()
export class GruposService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly socketService: AgoraSocketService,
  ) {}

  /**
   * Cria um grupo para o Link da Galera.
   */
  async criarGrupo(usuarioId: string, dto: CriarGrupoDto) {
    if (dto.empresa && !dto.nomeEmpresa?.trim()) {
      throw new BadRequestException('Informe o nome da empresa para grupos do tipo empresa.');
    }

    if (dto.pedidoId) {
      const pedido = await this.prisma.pedidoAgora.findUnique({
        where: { id: dto.pedidoId },
      });
      if (!pedido || pedido.clienteId !== usuarioId) {
        throw new BadRequestException('Pedido não encontrado para associar ao grupo.');
      }
    }

    if (dto.chamadoId) {
      const chamado = await this.prisma.chamadoAgora.findUnique({
        where: { id: dto.chamadoId },
      });
      if (!chamado || chamado.clienteId !== usuarioId) {
        throw new BadRequestException('Chamado não encontrado para associar ao grupo.');
      }
    }

    const codigo = gerarCodigoConvite();
    const agora = new Date();
    const expiraEm = new Date(agora.getTime() + dto.prazoVotacaoMin * 60 * 1000);

    const opcoesIds = dto.opcoes ? Array.from(new Set(dto.opcoes)) : [];

    const grupo = await this.prisma.$transaction(async (tx) => {
      const novoGrupo = await tx.grupoAgora.create({
        data: {
          organizadorId: usuarioId,
          codigo,
          titulo: dto.titulo.trim(),
          pedidoId: dto.pedidoId ?? null,
          chamadoId: dto.chamadoId ?? null,
          prazoVotacaoMin: dto.prazoVotacaoMin,
          expiraEm,
          empresa: Boolean(dto.empresa),
          nomeEmpresa: dto.nomeEmpresa?.trim() ?? null,
          limitePorPessoa:
            dto.limitePorPessoa !== undefined && dto.limitePorPessoa !== null
              ? new Prisma.Decimal(dto.limitePorPessoa)
              : null,
          opcoes: {
            createMany: {
              data: opcoesIds.map((pfId) => ({
                perfilFornecedorId: pfId,
              })),
            },
          },
        },
        include: {
          opcoes: {
            include: {
              perfilFornecedor: {
                select: { id: true, nomeComercial: true, logoUrl: true },
              },
            },
          },
        },
      });

      return novoGrupo;
    });

    return {
      id: grupo.id,
      codigo: grupo.codigo,
      titulo: grupo.titulo,
      expiraEm: grupo.expiraEm,
      prazoVotacaoMin: grupo.prazoVotacaoMin,
    };
  }

  /**
   * Obtém os dados completos do grupo para o organizador.
   */
  async obterGrupoOrganizador(usuarioId: string, grupoId: string) {
    const grupo = await this.prisma.grupoAgora.findUnique({
      where: { id: grupoId },
      include: {
        opcoes: {
          include: {
            perfilFornecedor: {
              select: { id: true, nomeComercial: true, logoUrl: true, telefone: false },
            },
          },
        },
        participantes: {
          orderBy: { criadoEm: 'asc' },
        },
        pedido: {
          include: {
            itens: true,
            perfilFornecedor: { select: { id: true, nomeComercial: true } },
            bairro: { select: { nome: true } },
          },
        },
        chamado: {
          select: { id: true, descricao: true, status: true },
        },
      },
    });

    if (!grupo || grupo.organizadorId !== usuarioId) {
      throw new NotFoundException('Grupo não encontrado.');
    }

    // Calcula contagem de votos por opção
    const contagemVotos = new Map<string, number>();
    for (const part of grupo.participantes) {
      if (part.opcaoVotadaId) {
        contagemVotos.set(part.opcaoVotadaId, (contagemVotos.get(part.opcaoVotadaId) ?? 0) + 1);
      }
    }

    const opcoesComVotos = grupo.opcoes.map((op) => ({
      id: op.id,
      perfilFornecedorId: op.perfilFornecedorId,
      nomeComercial: op.perfilFornecedor.nomeComercial,
      logoUrl: op.perfilFornecedor.logoUrl,
      votos: contagemVotos.get(op.id) ?? contagemVotos.get(op.perfilFornecedorId) ?? 0,
    }));

    // Participantes confirmados
    const confirmados = grupo.participantes
      .filter((p) => p.presenca === 'VOU')
      .map((p) => ({ id: p.id, apelido: p.apelido }));

    const totalPedido = grupo.pedido ? Number(grupo.pedido.total) : 0;
    const divisaoSugerida = calcularDivisaoIgual(totalPedido, confirmados);

    return {
      id: grupo.id,
      codigo: grupo.codigo,
      titulo: grupo.titulo,
      criadoEm: grupo.criadoEm,
      expiraEm: grupo.expiraEm,
      expirado: verificarPrazoVotacaoExpirado(grupo.expiraEm),
      prazoVotacaoMin: grupo.prazoVotacaoMin,
      empresa: grupo.empresa,
      nomeEmpresa: grupo.nomeEmpresa,
      limitePorPessoa: grupo.limitePorPessoa ? grupo.limitePorPessoa.toString() : null,
      divisaoManual: grupo.divisaoManual,
      divisaoSugerida,
      opcoes: opcoesComVotos,
      participantes: grupo.participantes.map((p) => ({
        id: p.id,
        apelido: p.apelido,
        presenca: p.presenca,
        preferencia: p.preferencia,
        opcaoVotadaId: p.opcaoVotadaId,
        valorIndividual: p.valorIndividual ? p.valorIndividual.toString() : null,
        acertou: p.acertou,
        criadoEm: p.criadoEm,
      })),
      totalConfirmados: confirmados.length,
      pedido: grupo.pedido
        ? {
            id: grupo.pedido.id,
            status: grupo.pedido.status,
            total: grupo.pedido.total.toString(),
            fornecedor: grupo.pedido.perfilFornecedor.nomeComercial,
          }
        : null,
    };
  }

  /**
   * Atualiza a divisão manual da conta no grupo.
   */
  async atualizarDivisao(usuarioId: string, grupoId: string, dto: AtualizarDivisaoDto) {
    const grupo = await this.prisma.grupoAgora.findUnique({
      where: { id: grupoId },
    });

    if (!grupo || grupo.organizadorId !== usuarioId) {
      throw new NotFoundException('Grupo não encontrado.');
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.itens) {
        // Só participantes deste grupo (evita IDOR entre grupos).
        const { count } = await tx.participanteGrupoAgora.updateMany({
          where: { id: item.participanteId, grupoId: grupo.id },
          data: {
            valorIndividual:
              item.valor !== undefined && item.valor !== null ? new Prisma.Decimal(item.valor) : undefined,
            acertou: item.acertou !== undefined ? item.acertou : undefined,
          },
        });
        if (count === 0) {
          throw new NotFoundException('Participante não encontrado neste grupo.');
        }
      }

      await tx.grupoAgora.update({
        where: { id: grupoId },
        data: { divisaoManual: dto.itens as any },
      });
    });

    this.socketService.emitirGrupo(grupo.id, grupo.codigo, 'divisao_atualizada', {
      grupoId: grupo.id,
      itens: dto.itens,
    });

    return { sucesso: true, mensagem: 'Divisão atualizada com sucesso.' };
  }

  /**
   * Gera o resumo imprimível para reembolso de happy hour da empresa.
   */
  async obterResumoReembolso(usuarioId: string, grupoId: string) {
    const grupo = await this.prisma.grupoAgora.findUnique({
      where: { id: grupoId },
      include: {
        pedido: {
          include: {
            itens: true,
            perfilFornecedor: true,
            bairro: true,
          },
        },
        participantes: true,
      },
    });

    if (!grupo || grupo.organizadorId !== usuarioId) {
      throw new NotFoundException('Grupo não encontrado.');
    }

    if (!grupo.empresa) {
      throw new BadRequestException('Este grupo não foi configurado como happy hour de empresa.');
    }

    const confirmadosApelidos = grupo.participantes
      .filter((p) => p.presenca === 'VOU')
      .map((p) => p.apelido);

    const itensMapeados = (grupo.pedido?.itens || []).map((i) => ({
      nome: i.nome,
      quantidade: i.quantidade,
      precoUnitario: i.precoUnitario.toString(),
      subtotal: i.subtotal.toString(),
    }));

    const totalPedido = grupo.pedido ? Number(grupo.pedido.total) : 0;
    const local = grupo.pedido?.bairro?.nome
      ? `${grupo.pedido.bairro.nome}, ${grupo.pedido.endereco ?? ''}`
      : grupo.pedido?.endereco ?? 'Local do evento';

    const params: ParametrosResumoReembolso = {
      nomeEmpresa: grupo.nomeEmpresa || 'Empresa',
      limitePorPessoa: grupo.limitePorPessoa ? Number(grupo.limitePorPessoa) : null,
      data: (grupo.pedido?.criadoEm ?? grupo.criadoEm).toISOString().split('T')[0],
      local,
      fornecedor: {
        nomeComercial: grupo.pedido?.perfilFornecedor?.nomeComercial ?? 'Combina Agora',
        cnpj: null,
      },
      itens: itensMapeados,
      totalPedido,
      participantesConfirmados: confirmadosApelidos,
    };

    return gerarResumoReembolso(params);
  }

  /**
   * Endpoint público: dados mínimos do convite SEM DADOS PESSOAIS (sem email/telefone/endereço).
   * Quando o cabeçalho X-Participante traz um token válido para este grupo, inclui `meuParticipante`.
   */
  async obterConvitePublico(codigo: string, tokenParticipante?: string) {
    const grupo = await this.prisma.grupoAgora.findUnique({
      where: { codigo },
      include: {
        opcoes: {
          include: {
            perfilFornecedor: {
              select: { id: true, nomeComercial: true, logoUrl: true },
            },
          },
        },
        participantes: {
          select: {
            id: true,
            apelido: true,
            presenca: true,
            preferencia: true,
            opcaoVotadaId: true,
          },
          orderBy: { criadoEm: 'asc' },
        },
        pedido: {
          select: {
            bairro: { select: { nome: true } },
            horarioDesejado: true,
          },
        },
      },
    });

    if (!grupo) {
      throw new NotFoundException('Convite não encontrado.');
    }

    const agora = new Date();
    const expirado = verificarPrazoVotacaoExpirado(grupo.expiraEm, agora);

    const contagemVotos = new Map<string, number>();
    for (const p of grupo.participantes) {
      if (p.opcaoVotadaId) {
        contagemVotos.set(p.opcaoVotadaId, (contagemVotos.get(p.opcaoVotadaId) ?? 0) + 1);
      }
    }

    const opcoesComVotos = grupo.opcoes.map((op) => ({
      id: op.id,
      perfilFornecedorId: op.perfilFornecedorId,
      nomeComercial: op.perfilFornecedor.nomeComercial,
      logoUrl: op.perfilFornecedor.logoUrl,
      votos: contagemVotos.get(op.id) ?? contagemVotos.get(op.perfilFornecedorId) ?? 0,
    }));

    const confirmadosCount = grupo.participantes.filter((p) => p.presenca === 'VOU').length;

    let meuParticipante: {
      id: string;
      apelido: string;
      presenca: string | null;
      preferencia: string | null;
      opcaoVotadaId: string | null;
    } | null = null;

    const tokenLimpo = typeof tokenParticipante === 'string' ? tokenParticipante.trim() : '';
    if (tokenLimpo && !verificarTokenParticipanteExpirado(grupo.expiraEm, agora)) {
      const tokenHash = hashTokenParticipante(tokenLimpo);
      meuParticipante = await this.prisma.participanteGrupoAgora.findFirst({
        where: { grupoId: grupo.id, tokenHash },
        select: {
          id: true,
          apelido: true,
          presenca: true,
          preferencia: true,
          opcaoVotadaId: true,
        },
      });
    }

    return {
      codigo: grupo.codigo,
      titulo: grupo.titulo,
      expiraEm: grupo.expiraEm,
      expirado,
      prazoVotacaoMin: grupo.prazoVotacaoMin,
      empresa: grupo.empresa,
      nomeEmpresa: grupo.nomeEmpresa,
      bairro: grupo.pedido?.bairro?.nome ?? null,
      horarioDesejado: grupo.pedido?.horarioDesejado ?? null,
      opcoes: opcoesComVotos,
      participantes: grupo.participantes,
      totalConfirmados: confirmadosCount,
      ...(meuParticipante ? { meuParticipante } : {}),
    };
  }

  /**
   * Endpoint público: entrar no grupo com apelido.
   * Gera token de participante aleatório e armazena apenas seu hash SHA-256.
   */
  async entrarGrupoConvite(codigo: string, apelido: string) {
    const grupo = await this.prisma.grupoAgora.findUnique({
      where: { codigo },
    });

    if (!grupo) {
      throw new NotFoundException('Convite não encontrado.');
    }

    // Rota pública: sem limite, qualquer pessoa com o link encheria o grupo (e o banco) de participantes.
    const jaNoGrupo = await this.prisma.participanteGrupoAgora.count({ where: { grupoId: grupo.id } });
    if (jaNoGrupo >= MAX_PARTICIPANTES_GRUPO) {
      throw new ConflictException('Este grupo já está cheio.');
    }

    const apelidoLimpo = apelido.replace(/<[^>]*>?/gm, '').trim();
    if (apelidoLimpo.length < 2 || apelidoLimpo.length > 40) {
      throw new BadRequestException('O apelido deve ter entre 2 e 40 caracteres.');
    }

    const token = gerarTokenParticipante();
    const tokenHash = hashTokenParticipante(token);

    const participante = await this.prisma.participanteGrupoAgora.create({
      data: {
        grupoId: grupo.id,
        apelido: apelidoLimpo,
        tokenHash,
      },
    });

    this.socketService.emitirGrupo(grupo.id, grupo.codigo, 'participante_entrou', {
      grupoId: grupo.id,
      participante: { id: participante.id, apelido: participante.apelido },
    });

    return {
      tokenParticipante: token,
      participanteId: participante.id,
      apelido: participante.apelido,
    };
  }

  /**
   * Valida o token de participante e garante que ele pertence ao grupo indicado pelo código.
   */
  async validarParticipantePorToken(codigo: string, token: string) {
    if (!token || typeof token !== 'string') {
      throw new ForbiddenException('Token de participante não informado.');
    }

    const grupo = await this.prisma.grupoAgora.findUnique({
      where: { codigo },
    });

    if (!grupo) {
      throw new NotFoundException('Convite não encontrado.');
    }

    const tokenHash = hashTokenParticipante(token);

    const participante = await this.prisma.participanteGrupoAgora.findFirst({
      where: { tokenHash },
    });

    if (!participante) {
      throw new ForbiddenException('Token de participante inválido.');
    }

    // O token de outro grupo NÃO funciona!
    if (participante.grupoId !== grupo.id) {
      throw new ForbiddenException('O token de outro grupo não funciona.');
    }

    // Token expira 48h após o encerramento do prazo
    if (verificarTokenParticipanteExpirado(grupo.expiraEm)) {
      throw new ForbiddenException('Token de participante expirado.');
    }

    return { grupo, participante };
  }

  /**
   * Registra ou altera o voto do participante.
   */
  async registrarVoto(codigo: string, token: string, opcaoIdOuPerfilId: string) {
    const { grupo, participante } = await this.validarParticipantePorToken(codigo, token);

    if (verificarPrazoVotacaoExpirado(grupo.expiraEm)) {
      throw new BadRequestException('Prazo de votação encerrado.');
    }

    const opcoes = await this.prisma.opcaoGrupoAgora.findMany({
      where: { grupoId: grupo.id },
    });

    const opcaoValida = opcoes.find(
      (op) => op.id === opcaoIdOuPerfilId || op.perfilFornecedorId === opcaoIdOuPerfilId,
    );

    // Só vale voto numa opção que existe neste grupo (nunca grava um id qualquer vindo do cliente).
    if (!opcaoValida) {
      throw new BadRequestException('Opção de voto inválida para este grupo.');
    }

    const opcaoId = opcaoValida.id;

    await this.prisma.participanteGrupoAgora.update({
      where: { id: participante.id },
      data: { opcaoVotadaId: opcaoId },
    });

    this.socketService.emitirGrupo(grupo.id, grupo.codigo, 'voto', {
      grupoId: grupo.id,
      participanteId: participante.id,
      opcaoVotadaId: opcaoId,
    });

    return { sucesso: true, mensagem: 'Voto registrado com sucesso.' };
  }

  /**
   * Registra presença e preferência do participante.
   */
  async registrarPresenca(
    codigo: string,
    token: string,
    resposta: 'VOU' | 'NAO_VOU' | 'TALVEZ',
    preferencia?: string,
  ) {
    const { grupo, participante } = await this.validarParticipantePorToken(codigo, token);

    if (verificarPrazoVotacaoExpirado(grupo.expiraEm)) {
      throw new BadRequestException('Prazo de votação encerrado.');
    }

    const preferenciaLimpa = preferencia ? preferencia.trim().slice(0, 80) : null;

    await this.prisma.participanteGrupoAgora.update({
      where: { id: participante.id },
      data: {
        presenca: resposta,
        preferencia: preferenciaLimpa,
      },
    });

    this.socketService.emitirGrupo(grupo.id, grupo.codigo, 'presenca', {
      grupoId: grupo.id,
      participanteId: participante.id,
      presenca: resposta,
      preferencia: preferenciaLimpa,
    });

    return { sucesso: true, mensagem: 'Presença atualizada com sucesso.' };
  }
}
