import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PapelAvaliacao,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  type Avaliacao,
} from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { CriarAvaliacaoDto } from '../dto/criar-avaliacao.dto';
import { AvaliacoesRepository, type AvaliacaoDoFornecedor } from '../repository/avaliacoes.repository';

@Injectable()
export class AvaliacoesService {
  constructor(
    private readonly avaliacoes: AvaliacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly prisma: PrismaService,
  ) {}

  async criar(
    usuarioId: string,
    contratacaoId: string,
    dto: CriarAvaliacaoDto,
  ): Promise<Avaliacao> {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      select: {
        id: true,
        status: true,
        evento: {
          select: {
            organizadorId: true,
            data: true,
          },
        },
        perfilFornecedor: {
          select: {
            usuarioId: true,
          },
        },
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    let autor: PapelAvaliacao;
    if (contratacao.evento.organizadorId === usuarioId) {
      autor = PapelAvaliacao.ORGANIZADOR;
    } else if (contratacao.perfilFornecedor.usuarioId === usuarioId) {
      autor = PapelAvaliacao.FORNECEDOR;
    } else {
      throw new NotFoundException('Contratação não encontrada');
    }

    if (contratacao.status !== StatusContratacao.ATIVA) {
      throw new BadRequestException('Apenas contratações ativas podem ser avaliadas');
    }

    const agora = new Date();
    if (agora <= contratacao.evento.data) {
      throw new BadRequestException('Avaliações só podem ser feitas após a data do evento');
    }

    const existente = await this.avaliacoes.buscarPorContratacaoEAutor(contratacaoId, autor);
    if (existente) {
      throw new ConflictException('Você já avaliou esta contratação');
    }

    try {
      return await this.avaliacoes.criar({
        contratacaoId,
        autor,
        nota: dto.nota,
        comentario: dto.comentario?.trim() || null,
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Você já avaliou esta contratação');
      }
      throw err;
    }
  }

  async listarPorFornecedor(
    fornecedorId: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<AvaliacaoDoFornecedor>> {
    const fornecedor = await this.fornecedores.buscarPorId(fornecedorId);
    if (!fornecedor || fornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new NotFoundException('Fornecedor não encontrado');
    }

    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.avaliacoes.listarPorFornecedor(fornecedorId, skip, porPagina),
      this.avaliacoes.contarPorFornecedor(fornecedorId),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }
}
