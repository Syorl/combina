import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  AlvoDenuncia,
  MotivoDenuncia,
  StatusAprovacaoFornecedor,
  StatusDenuncia,
  StatusOcorrencia,
  StatusVerificacao,
  TipoNotificacao,
  type Denuncia,
} from '../../../generated/prisma/client';
import { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { FornecedoresService } from '../../fornecedores/service/fornecedores.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AcaoModeracao, DecidirDenunciaDto } from '../dto/decidir-denuncia.dto';
import { FiltroDenunciasAdminDto } from '../dto/filtro-denuncias-admin.dto';
import {
  FiltroFilaAdminDto,
  PrioridadeFilaAdmin,
  TipoFilaAdmin,
} from '../dto/filtro-fila-admin.dto';
import {
  MetricasAdminResultado,
  ModeracaoRepository,
  ResumoAdmin,
} from '../repository/moderacao.repository';

export interface ItemDenunciaAdmin {
  id: string;
  denuncianteId: string;
  alvo: AlvoDenuncia;
  alvoId: string;
  motivo: MotivoDenuncia;
  descricao: string | null;
  status: StatusDenuncia;
  decisao: string | null;
  decididaPorId: string | null;
  decididaEm: Date | null;
  criadoEm: Date;
  resumoAlvo: Record<string, any> | null;
  totalDenunciasAbertasDoAlvo: number;
}

@Injectable()
export class ModeracaoService {
  constructor(
    private readonly repo: ModeracaoRepository,
    private readonly fornecedoresService: FornecedoresService,
    private readonly auditoria: AuditoriaService,
    private readonly prisma: PrismaService,
    @Optional() private readonly notificacoes?: NotificacoesService,
  ) {}

  async listarDenuncias(
    filtros: FiltroDenunciasAdminDto,
  ): Promise<RespostaPaginada<ItemDenunciaAdmin>> {
    const pagina = filtros.pagina ?? 1;
    const porPagina = filtros.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [registros, total] = await Promise.all([
      this.repo.listarDenuncias(filtros, skip, porPagina),
      this.repo.contarDenuncias(filtros),
    ]);

    const dados: ItemDenunciaAdmin[] = await Promise.all(
      registros.map(async (d) => {
        const [resumoAlvo, totalDenunciasAbertasDoAlvo] = await Promise.all([
          this.repo.obterResumoAlvo(d.alvo, d.alvoId),
          this.repo.contarAbertasPorAlvo(d.alvo, d.alvoId),
        ]);

        return {
          id: d.id,
          denuncianteId: d.denuncianteId,
          alvo: d.alvo,
          alvoId: d.alvoId,
          motivo: d.motivo,
          descricao: d.descricao,
          status: d.status,
          decisao: d.decisao,
          decididaPorId: d.decididaPorId,
          decididaEm: d.decididaEm,
          criadoEm: d.criadoEm,
          resumoAlvo,
          totalDenunciasAbertasDoAlvo,
        };
      }),
    );

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async decidirDenuncia(
    adminId: string,
    denunciaId: string,
    dto: DecidirDenunciaDto,
  ): Promise<Denuncia> {
    const { resultado, alvo, alvoId } = await this.aplicarDecisao(adminId, denunciaId, dto);
    await this.auditoria.registrar({
      acao: 'ADMIN_DENUNCIA_DECIDIDA',
      atorId: adminId,
      alvoTipo: 'denuncia',
      alvoId: denunciaId,
      detalhes: { acaoModeracao: dto.acao, alvo, alvoDenunciadoId: alvoId, status: resultado.status },
    });
    return resultado;
  }

  private async aplicarDecisao(
    adminId: string,
    denunciaId: string,
    dto: DecidirDenunciaDto,
  ): Promise<{ resultado: Denuncia; alvo: AlvoDenuncia; alvoId: string }> {
    const denuncia = await this.repo.buscarDenunciaPorId(denunciaId);
    if (!denuncia) {
      throw new NotFoundException('Denúncia não encontrada');
    }

    if (denuncia.status !== StatusDenuncia.ABERTA) {
      throw new ConflictException('Denúncia já decidida');
    }

    if (dto.acao === AcaoModeracao.OCULTAR) {
      if (denuncia.alvo === AlvoDenuncia.PERFIL_FORNECEDOR) {
        throw new BadRequestException(
          'Ação OCULTAR só é permitida para avaliação ou mensagem',
        );
      }

      return this.concluir(denuncia, this.repo.executarDecisaoTransacional({
        denunciaId,
        alvo: denuncia.alvo,
        alvoId: denuncia.alvoId,
        novoStatus: StatusDenuncia.PROCEDENTE,
        decisao: dto.decisao,
        decididaPorId: adminId,
        ocultarAlvo: true,
      }));
    }

    if (dto.acao === AcaoModeracao.SUSPENDER_FORNECEDOR) {
      if (denuncia.alvo !== AlvoDenuncia.PERFIL_FORNECEDOR) {
        throw new BadRequestException(
          'Ação SUSPENDER_FORNECEDOR só é permitida para perfil de fornecedor',
        );
      }

      // Reusa a suspensão existente de admin/fornecedores com a notificação
      await this.fornecedoresService.suspender(denuncia.alvoId, dto.decisao, adminId);

      return this.concluir(denuncia, this.repo.executarDecisaoTransacional({
        denunciaId,
        alvo: denuncia.alvo,
        alvoId: denuncia.alvoId,
        novoStatus: StatusDenuncia.PROCEDENTE,
        decisao: dto.decisao,
        decididaPorId: adminId,
        ocultarAlvo: false,
      }));
    }

    if (dto.acao === AcaoModeracao.MANTER) {
      return this.concluir(denuncia, this.repo.executarDecisaoTransacional({
        denunciaId,
        alvo: denuncia.alvo,
        alvoId: denuncia.alvoId,
        novoStatus: StatusDenuncia.ARQUIVADA,
        decisao: dto.decisao,
        decididaPorId: adminId,
        ocultarAlvo: false,
      }));
    }

    if (dto.acao === AcaoModeracao.ADVERTIR) {
      const autorId = await this.obterAutorDoAlvo(denuncia.alvo, denuncia.alvoId);
      if (autorId && this.notificacoes) {
        await this.notificacoes.notificar({
          usuarioId: autorId,
          tipo: TipoNotificacao.MODERACAO_ADVERTENCIA,
          titulo: 'Advertência de moderação',
          mensagem: `Seu conteúdo recebeu uma advertência da moderação: ${dto.decisao}`,
          link: '/notificacoes',
        });
      }

      return this.concluir(denuncia, this.repo.executarDecisaoTransacional({
        denunciaId,
        alvo: denuncia.alvo,
        alvoId: denuncia.alvoId,
        novoStatus: StatusDenuncia.PROCEDENTE,
        decisao: dto.decisao,
        decididaPorId: adminId,
        ocultarAlvo: false,
      }));
    }

    if (dto.acao === AcaoModeracao.ARQUIVAR) {
      return this.concluir(denuncia, this.repo.executarDecisaoTransacional({
        denunciaId,
        alvo: denuncia.alvo,
        alvoId: denuncia.alvoId,
        novoStatus: StatusDenuncia.ARQUIVADA,
        decisao: dto.decisao,
        decididaPorId: adminId,
        ocultarAlvo: false,
      }));
    }

    throw new BadRequestException('Ação de moderação inválida');
  }

  private async concluir(
    denuncia: { alvo: AlvoDenuncia; alvoId: string },
    execucao: Promise<Denuncia>,
  ): Promise<{ resultado: Denuncia; alvo: AlvoDenuncia; alvoId: string }> {
    return { resultado: await execucao, alvo: denuncia.alvo, alvoId: denuncia.alvoId };
  }

  private async obterAutorDoAlvo(alvo: AlvoDenuncia, alvoId: string): Promise<string | null> {
    if (alvo === AlvoDenuncia.MENSAGEM) {
      const msg = await this.prisma.mensagem?.findUnique({
        where: { id: alvoId },
        select: { autorId: true },
      });
      return msg?.autorId ?? null;
    }

    if (alvo === AlvoDenuncia.AVALIACAO) {
      const aval = await this.prisma.avaliacao?.findUnique({
        where: { id: alvoId },
        include: {
          contratacao: {
            select: {
              perfilFornecedor: { select: { usuarioId: true } },
              evento: { select: { organizadorId: true } },
            },
          },
        },
      });
      if (!aval) return null;
      if (aval.autor === 'ORGANIZADOR') {
        return aval.contratacao?.evento?.organizadorId ?? null;
      }
      return aval.contratacao?.perfilFornecedor?.usuarioId ?? null;
    }

    if (alvo === AlvoDenuncia.PERFIL_FORNECEDOR) {
      const perfil = await this.prisma.perfilFornecedor?.findUnique({
        where: { id: alvoId },
        select: { usuarioId: true },
      });
      return perfil?.usuarioId ?? null;
    }

    return null;
  }

  async restaurarAvaliacao(id: string, adminId?: string): Promise<{ id: string }> {
    const avaliacao = await this.repo.buscarAvaliacao(id);
    if (!avaliacao) {
      throw new NotFoundException('Avaliação não encontrada');
    }

    await this.repo.restaurarAvaliacao(id);
    await this.auditoria.registrar({ acao: 'ADMIN_MODERACAO_RESTAURADA', atorId: adminId, alvoTipo: 'avaliacao', alvoId: id });
    return { id };
  }

  async restaurarMensagem(id: string, adminId?: string): Promise<{ id: string }> {
    const mensagem = await this.repo.buscarMensagem(id);
    if (!mensagem) {
      throw new NotFoundException('Mensagem não encontrada');
    }

    await this.repo.restaurarMensagem(id);
    await this.auditoria.registrar({ acao: 'ADMIN_MODERACAO_RESTAURADA', atorId: adminId, alvoTipo: 'mensagem', alvoId: id });
    return { id };
  }

  obterResumo(): Promise<ResumoAdmin> {
    return this.repo.obterResumoGeral();
  }

  obterMetricas(periodo?: string | number): Promise<MetricasAdminResultado> {
    return this.repo.obterMetricas(periodo);
  }

  async obterFilaUnificada(filtros: FiltroFilaAdminDto) {
    const agora = new Date();
    const itens: Array<{
      id: string;
      protocolo: string;
      tipo: TipoFilaAdmin;
      prioridade: PrioridadeFilaAdmin;
      titulo: string;
      descricao: string | null;
      solicitante: {
        id: string;
        nome?: string;
        email?: string;
      } | null;
      criadoEm: Date;
      historico?: any[];
      dados: Record<string, any>;
    }> = [];

    const buscarDenuncias = !filtros.tipo || filtros.tipo === TipoFilaAdmin.DENUNCIA;
    const buscarOcorrencias = !filtros.tipo || filtros.tipo === TipoFilaAdmin.OCORRENCIA;
    const buscarVerificacoes = !filtros.tipo || filtros.tipo === TipoFilaAdmin.VERIFICACAO;
    const buscarFornecedores = !filtros.tipo || filtros.tipo === TipoFilaAdmin.FORNECEDOR_PENDENTE;

    const [denuncias, ocorrencias, verificacoes, fornecedores] = await Promise.all([
      buscarDenuncias
        ? this.prisma.denuncia.findMany({
            where: { status: StatusDenuncia.ABERTA },
            include: { denunciante: { select: { id: true, nome: true, email: true } } },
          })
        : Promise.resolve([]),
      buscarOcorrencias
        ? this.prisma.ocorrencia.findMany({
            where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
            include: {
              autor: { select: { id: true, nome: true, email: true } },
              historico: { orderBy: { criadoEm: 'asc' } },
              contratacao: {
                select: {
                  id: true,
                  valor: true,
                  evento: { select: { id: true, nome: true, data: true } },
                  pagamentos: {
                    select: {
                      id: true,
                      tipo: true,
                      valor: true,
                      status: true,
                      criadoEm: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      buscarVerificacoes
        ? this.prisma.verificacaoFornecedor.findMany({
            where: { status: StatusVerificacao.PENDENTE },
            include: {
              perfilFornecedor: {
                select: {
                  id: true,
                  nomeComercial: true,
                  usuario: { select: { id: true, nome: true, email: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      buscarFornecedores
        ? this.prisma.perfilFornecedor.findMany({
            where: { statusAprovacao: StatusAprovacaoFornecedor.PENDENTE },
            include: { usuario: { select: { id: true, nome: true, email: true } } },
          })
        : Promise.resolve([]),
    ]);

    for (const d of denuncias) {
      const alta = d.motivo === MotivoDenuncia.FRAUDE;
      itens.push({
        id: d.id,
        protocolo: `DN-${d.id.slice(0, 6).toUpperCase()}`,
        tipo: TipoFilaAdmin.DENUNCIA,
        prioridade: alta ? PrioridadeFilaAdmin.ALTA : PrioridadeFilaAdmin.BAIXA,
        titulo: `Denúncia: ${d.motivo}`,
        descricao: d.descricao,
        solicitante: d.denunciante,
        criadoEm: d.criadoEm,
        dados: { alvo: d.alvo, alvoId: d.alvoId },
      });
    }

    for (const o of ocorrencias) {
      const horasAteEvento = o.contratacao.evento.data
        ? (o.contratacao.evento.data.getTime() - agora.getTime()) / (3600 * 1000)
        : null;
      const ehUrgente =
        o.tipo === 'NAO_COMPARECEU' ||
        o.tipo === 'ATRASO' ||
        (horasAteEvento !== null && horasAteEvento <= 48);

      const pagamentos = o.contratacao.pagamentos ?? [];
      const valorCongelado = pagamentos
        .filter((p) => p.status === 'EM_CUSTODIA')
        .reduce((acc, p) => acc + Number(p.valor), 0);

      itens.push({
        id: o.id,
        protocolo: o.protocolo || `OC-${o.id.slice(0, 6).toUpperCase()}`,
        tipo: TipoFilaAdmin.OCORRENCIA,
        prioridade: ehUrgente ? PrioridadeFilaAdmin.ALTA : PrioridadeFilaAdmin.MEDIA,
        titulo: `Ocorrência: ${o.tipo}`,
        descricao: o.descricao,
        solicitante: o.autor,
        criadoEm: o.criadoEm,
        historico: o.historico,
        dados: {
          contratacaoId: o.contratacaoId,
          eventoNome: o.contratacao.evento.nome,
          valor: o.contratacao.valor.toFixed(2),
          valorCongelado: valorCongelado.toFixed(2),
          pagamentos,
        },
      });
    }

    for (const v of verificacoes) {
      itens.push({
        id: v.id,
        protocolo: `VF-${v.id.slice(0, 6).toUpperCase()}`,
        tipo: TipoFilaAdmin.VERIFICACAO,
        prioridade: PrioridadeFilaAdmin.MEDIA,
        titulo: `Selo Verificado: ${v.perfilFornecedor.nomeComercial}`,
        descricao: `CNPJ: ${v.cnpj} - ${v.razaoSocial}`,
        solicitante: v.perfilFornecedor.usuario,
        criadoEm: v.criadoEm,
        dados: {
          perfilFornecedorId: v.perfilFornecedorId,
          cnpj: v.cnpj,
          razaoSocial: v.razaoSocial,
          telefoneVerificado: v.telefoneVerificado,
          comprovanteEnderecoDescricao: v.comprovanteEnderecoDescricao,
        },
      });
    }

    for (const f of fornecedores) {
      itens.push({
        id: f.id,
        protocolo: `FP-${f.id.slice(0, 6).toUpperCase()}`,
        tipo: TipoFilaAdmin.FORNECEDOR_PENDENTE,
        prioridade: PrioridadeFilaAdmin.BAIXA,
        titulo: `Novo Fornecedor: ${f.nomeComercial}`,
        descricao: f.descricao,
        solicitante: f.usuario,
        criadoEm: f.criadoEm,
        dados: {
          perfilFornecedorId: f.id,
          cidade: f.cidade,
          uf: f.uf,
        },
      });
    }

    let filtrados = itens;
    if (filtros.prioridade) {
      filtrados = filtrados.filter((i) => i.prioridade === filtros.prioridade);
    }

    const prioridadePeso: Record<PrioridadeFilaAdmin, number> = {
      [PrioridadeFilaAdmin.ALTA]: 1,
      [PrioridadeFilaAdmin.MEDIA]: 2,
      [PrioridadeFilaAdmin.BAIXA]: 3,
    };

    filtrados.sort((a, b) => {
      const pesoDiff = prioridadePeso[a.prioridade] - prioridadePeso[b.prioridade];
      if (pesoDiff !== 0) return pesoDiff;
      return a.criadoEm.getTime() - b.criadoEm.getTime();
    });

    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? 20;
    const total = filtrados.length;
    const inicio = (pagina - 1) * limite;
    const paginados = filtrados.slice(inicio, inicio + limite);

    return {
      dados: paginados,
      total,
      pagina,
      limite,
      totalPaginas: Math.ceil(total / limite) || 1,
    };
  }
}
