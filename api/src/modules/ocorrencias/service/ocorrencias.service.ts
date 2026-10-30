import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AcaoAuditoria,
  DecisaoOcorrencia,
  PapelAvaliacao,
  Prisma,
  StatusOcorrencia,
  StatusPagamento,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { CriarOcorrenciaDto } from '../dto/criar-ocorrencia.dto';
import { DecidirOcorrenciaDto } from '../dto/decidir-ocorrencia.dto';
import { ResponderOcorrenciaDto } from '../dto/responder-ocorrencia.dto';
import { OcorrenciasRepository } from '../repository/ocorrencias.repository';

@Injectable()
export class OcorrenciasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ocorrenciasRepo: OcorrenciasRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async abrirOcorrencia(usuarioId: string, contratacaoId: string, dto: CriarOcorrenciaDto) {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: true,
        perfilFornecedor: true,
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada.');
    }

    const ehOrganizador = contratacao.evento.organizadorId === usuarioId;
    const ehFornecedor = contratacao.perfilFornecedor.usuarioId === usuarioId;

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Contratação não encontrada.');
    }

    // Prazo: até 7 dias corridos após o evento
    if (!contratacao.evento.data) {
      throw new BadRequestException('Evento sem data definida não permite abertura de ocorrência.');
    }
    const agora = new Date();
    const dataEvento = new Date(contratacao.evento.data);
    const limite7Dias = new Date(dataEvento.getTime() + 7 * 24 * 60 * 60 * 1000);

    if (agora < dataEvento) {
      throw new BadRequestException('Ocorrências só podem ser abertas a partir da realização do evento.');
    }

    if (agora > limite7Dias) {
      throw new BadRequestException('O prazo de 7 dias após o evento para abertura de ocorrência já expirou.');
    }

    // Verifica se já existe ocorrência em andamento para esta contratação
    const existente = await this.ocorrenciasRepo.buscarAbertaPorContratacao(contratacaoId);
    if (existente) {
      throw new ConflictException('Já existe uma ocorrência aberta para esta contratação.');
    }

    const papelAutor = ehOrganizador ? PapelAvaliacao.ORGANIZADOR : PapelAvaliacao.FORNECEDOR;
    const protocolo = await this.ocorrenciasRepo.gerarProximoProtocolo();

    const ocorrencia = await this.ocorrenciasRepo.criar({
      protocolo,
      contratacaoId,
      autorId: usuarioId,
      papelAutor,
      tipo: dto.tipo,
      descricao: dto.descricao.trim(),
      evidenciasTexto: dto.evidenciasTexto?.trim() || null,
    });

    // Notifica a outra parte
    const destinatarioId = ehOrganizador
      ? contratacao.perfilFornecedor.usuarioId
      : contratacao.evento.organizadorId;

    await this.notificacoes.notificar({
      usuarioId: destinatarioId,
      tipo: TipoNotificacao.OCORRENCIA_ABERTA,
      titulo: 'Nova ocorrência aberta',
      mensagem: `Uma ocorrência (protocolo ${protocolo}) foi aberta referente ao evento "${contratacao.evento.nome}". O repasse financeiro foi congelado preventivamente.`,
      link: `/ocorrencias/${ocorrencia.id}`,
    });

    return ocorrencia;
  }

  async responderOcorrencia(usuarioId: string, ocorrenciaId: string, dto: ResponderOcorrenciaDto) {
    const ocorrencia = await this.ocorrenciasRepo.buscarPorId(ocorrenciaId);

    if (!ocorrencia) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }

    // O autor não pode responder como parte contrária
    if (ocorrencia.autorId === usuarioId) {
      throw new BadRequestException('O autor da ocorrência não pode responder como parte contrária.');
    }

    // Quem responde deve ser a outra parte da contratação
    const contratacao = ocorrencia.contratacao;
    const ehOrganizador = contratacao.evento.organizadorId === usuarioId;
    const ehFornecedor = contratacao.perfilFornecedor.usuarioId === usuarioId;

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }

    if (ocorrencia.papelAutor === PapelAvaliacao.ORGANIZADOR && !ehFornecedor) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }

    if (ocorrencia.papelAutor === PapelAvaliacao.FORNECEDOR && !ehOrganizador) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }

    if (ocorrencia.status !== StatusOcorrencia.ABERTA || ocorrencia.resposta) {
      throw new ConflictException('Esta ocorrência já foi respondida ou não está aberta.');
    }

    const agora = new Date();
    const atualizada = await this.prisma.$transaction(async (tx) => {
      const oc = await tx.ocorrencia.update({
        where: { id: ocorrenciaId },
        data: {
          resposta: dto.resposta.trim(),
          respostaEm: agora,
          status: StatusOcorrencia.EM_ANALISE,
        },
      });

      await tx.historicoOcorrencia.create({
        data: {
          ocorrenciaId,
          atorId: usuarioId,
          titulo: 'Resposta enviada',
          descricao: dto.resposta.trim(),
        },
      });

      return oc;
    });

    // Notifica o autor da ocorrência
    await this.notificacoes.notificar({
      usuarioId: ocorrencia.autorId,
      tipo: TipoNotificacao.OCORRENCIA_RESPONDIDA,
      titulo: 'Resposta recebida sobre a ocorrência',
      mensagem: `A outra parte enviou sua resposta para a ocorrência ${ocorrencia.protocolo}. O caso está agora sob análise da moderação.`,
      link: `/ocorrencias/${ocorrencia.id}`,
    });

    return atualizada;
  }

  async decidirOcorrencia(adminId: string, ocorrenciaId: string, dto: DecidirOcorrenciaDto) {
    const ocorrencia = await this.ocorrenciasRepo.buscarPorId(ocorrenciaId);

    if (!ocorrencia) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }

    if (ocorrencia.status === StatusOcorrencia.RESOLVIDA) {
      throw new ConflictException('Esta ocorrência já foi decidida.');
    }

    if (dto.decisao === DecisaoOcorrencia.ACORDO_PARCIAL) {
      if (
        dto.percentualReembolso === undefined ||
        dto.percentualReembolso < 1 ||
        dto.percentualReembolso > 99
      ) {
        throw new BadRequestException('Para acordo parcial, informe um percentual de reembolso entre 1% e 99%.');
      }
    }

    // Calcula total pago
    const pagamentos = await this.prisma.pagamento.findMany({
      where: {
        contratacaoId: ocorrencia.contratacaoId,
        status: { in: [StatusPagamento.EM_CUSTODIA, StatusPagamento.PAGO, StatusPagamento.REPASSADO] },
      },
    });

    const totalPago = pagamentos.reduce(
      (acc, p) => acc.plus(p.valor),
      new Prisma.Decimal(0),
    );

    let percentualReembolso: number;
    let valorReembolso: Prisma.Decimal;
    let valorLiberado: Prisma.Decimal;

    if (dto.decisao === DecisaoOcorrencia.LIBERAR_FORNECEDOR) {
      percentualReembolso = 0;
      valorReembolso = new Prisma.Decimal(0);
      valorLiberado = totalPago;
    } else if (dto.decisao === DecisaoOcorrencia.REEMBOLSO_INTEGRAL) {
      percentualReembolso = 100;
      valorReembolso = totalPago;
      valorLiberado = new Prisma.Decimal(0);
    } else {
      percentualReembolso = dto.percentualReembolso!;
      const valorReemb = Number(((Number(totalPago) * percentualReembolso) / 100).toFixed(2));
      const valorLib = Number((Number(totalPago) - valorReemb).toFixed(2));
      valorReembolso = new Prisma.Decimal(valorReemb);
      valorLiberado = new Prisma.Decimal(valorLib);
    }

    const agora = new Date();

    const decidida = await this.prisma.$transaction(async (tx) => {
      // Atualiza pagamentos em custódia conforme a decisão
      if (dto.decisao === DecisaoOcorrencia.LIBERAR_FORNECEDOR) {
        await tx.pagamento.updateMany({
          where: {
            contratacaoId: ocorrencia.contratacaoId,
            status: StatusPagamento.EM_CUSTODIA,
          },
          data: {
            status: StatusPagamento.REPASSADO,
            repassadoEm: agora,
          },
        });
        await tx.contratacao.update({
          where: { id: ocorrencia.contratacaoId },
          data: { repassadoEm: agora },
        });
      } else if (dto.decisao === DecisaoOcorrencia.REEMBOLSO_INTEGRAL) {
        await tx.pagamento.updateMany({
          where: {
            contratacaoId: ocorrencia.contratacaoId,
            status: StatusPagamento.EM_CUSTODIA,
          },
          data: {
            status: StatusPagamento.REEMBOLSADO,
            reembolsadoEm: agora,
          },
        });
      }

      // Atualiza ocorrência
      const oc = await tx.ocorrencia.update({
        where: { id: ocorrenciaId },
        data: {
          status: StatusOcorrencia.RESOLVIDA,
          decisao: dto.decisao,
          decisaoJustificativa: dto.justificativa.trim(),
          percentualReembolso,
          valorReembolso,
          valorLiberado,
          decididoPorId: adminId,
          decididoEm: agora,
        },
      });

      // Registra no histórico
      await tx.historicoOcorrencia.create({
        data: {
          ocorrenciaId,
          atorId: adminId,
          titulo: 'Decisão da moderação',
          descricao: dto.justificativa.trim(),
        },
      });

      // Registra auditoria
      await this.auditoria.registrarEm(tx, {
        acao: AcaoAuditoria.ADMIN_OCORRENCIA_DECIDIDA,
        atorId: adminId,
        alvoTipo: 'ocorrencia',
        alvoId: ocorrenciaId,
      });

      return oc;
    });

    // Notifica ambas as partes
    const contratacao = ocorrencia.contratacao;
    const msg = `A ocorrência ${ocorrencia.protocolo} foi decidida pela moderação: ${dto.decisao}.`;

    await this.notificacoes.notificar({
      usuarioId: contratacao.evento.organizadorId,
      tipo: TipoNotificacao.OCORRENCIA_DECIDIDA,
      titulo: 'Decisão sobre a ocorrência',
      mensagem: msg,
      link: `/ocorrencias/${ocorrencia.id}`,
    });

    await this.notificacoes.notificar({
      usuarioId: contratacao.perfilFornecedor.usuarioId,
      tipo: TipoNotificacao.OCORRENCIA_DECIDIDA,
      titulo: 'Decisão sobre a ocorrência',
      mensagem: msg,
      link: `/ocorrencias/${ocorrencia.id}`,
    });

    return decidida;
  }

  async buscarPorId(usuarioId: string, ocorrenciaId: string, isAdmin = false) {
    const ocorrencia = await this.ocorrenciasRepo.buscarPorId(ocorrenciaId);

    if (!ocorrencia) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }

    if (!isAdmin) {
      const contratacao = ocorrencia.contratacao;
      const ehOrganizador = contratacao.evento.organizadorId === usuarioId;
      const ehFornecedor = contratacao.perfilFornecedor.usuarioId === usuarioId;

      if (!ehOrganizador && !ehFornecedor) {
        throw new NotFoundException('Ocorrência não encontrada.');
      }
    }

    const pagamentos = ocorrencia.contratacao?.pagamentos ?? [];
    const valorCongelado = pagamentos
      .filter((p) => p.status === StatusPagamento.EM_CUSTODIA)
      .reduce((acc, p) => acc.plus(p.valor), new Prisma.Decimal(0));

    return {
      ...ocorrencia,
      valorCongelado: valorCongelado.toFixed(2),
    };
  }

  async listarMinhas(usuarioId: string, status?: StatusOcorrencia, pagina = 1, porPagina = 20) {
    const skip = (pagina - 1) * porPagina;
    const [ocorrencias, total] = await Promise.all([
      this.ocorrenciasRepo.listarPorUsuario(usuarioId, status, skip, porPagina),
      this.ocorrenciasRepo.contarPorUsuario(usuarioId, status),
    ]);

    const dados = ocorrencias.map((oc) => {
      const pagamentos = oc.contratacao?.pagamentos ?? [];
      const valorCongelado = pagamentos
        .filter((p) => p.status === StatusPagamento.EM_CUSTODIA)
        .reduce((acc, p) => acc.plus(p.valor), new Prisma.Decimal(0));

      return {
        ...oc,
        valorCongelado: valorCongelado.toFixed(2),
      };
    });

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async listarAdmin(status?: StatusOcorrencia, pagina = 1, porPagina = 20) {
    const skip = (pagina - 1) * porPagina;
    const [ocorrencias, total] = await Promise.all([
      this.ocorrenciasRepo.listarAdmin(status, skip, porPagina),
      this.ocorrenciasRepo.contarAdmin(status),
    ]);

    const dados = ocorrencias.map((oc) => {
      const pagamentos = oc.contratacao?.pagamentos ?? [];
      const valorCongelado = pagamentos
        .filter((p) => p.status === StatusPagamento.EM_CUSTODIA)
        .reduce((acc, p) => acc.plus(p.valor), new Prisma.Decimal(0));

      return {
        ...oc,
        valorCongelado: valorCongelado.toFixed(2),
      };
    });

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }
}
