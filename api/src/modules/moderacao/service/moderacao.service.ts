import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AlvoDenuncia,
  MotivoDenuncia,
  StatusDenuncia,
  type Denuncia,
} from '../../../generated/prisma/client';
import { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { FornecedoresService } from '../../fornecedores/service/fornecedores.service';
import { AcaoModeracao, DecidirDenunciaDto } from '../dto/decidir-denuncia.dto';
import { FiltroDenunciasAdminDto } from '../dto/filtro-denuncias-admin.dto';
import {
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
}
