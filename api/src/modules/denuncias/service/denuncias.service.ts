import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AlvoDenuncia,
  PapelAvaliacao,
  StatusAprovacaoFornecedor,
} from '../../../generated/prisma/client';
import { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { CriarDenunciaDto } from '../dto/criar-denuncia.dto';
import {
  DenunciaCriadaProjetada,
  DenunciasRepository,
  MinhaDenunciaProjetada,
} from '../repository/denuncias.repository';

export const LIMITE_DENUNCIAS_DIA = 10;

@Injectable()
export class DenunciasService {
  constructor(private readonly repo: DenunciasRepository) {}

  async criar(
    usuarioId: string,
    dto: CriarDenunciaDto,
  ): Promise<DenunciaCriadaProjetada> {
    // 1. Limite: 10 denúncias por usuário por dia (429)
    const hojeInicio = new Date();
    hojeInicio.setHours(0, 0, 0, 0);
    const totalHoje = await this.repo.contarDenunciasHoje(usuarioId, hojeInicio);
    if (totalHoje >= LIMITE_DENUNCIAS_DIA) {
      throw new HttpException(
        'Limite de 10 denúncias por dia atingido',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // 2. Validação das regras do alvo (qualquer violação ou inexistência -> 404)
    await this.validarAlvo(usuarioId, dto.alvo, dto.alvoId);

    // 3. Mesma pessoa com denúncia ABERTA para o mesmo alvo -> 409
    const aberta = await this.repo.buscarAbertaDoDenunciante(
      usuarioId,
      dto.alvo,
      dto.alvoId,
    );
    if (aberta) {
      throw new ConflictException(
        'Já existe uma denúncia aberta para este alvo por este usuário',
      );
    }

    return this.repo.criar({
      denuncianteId: usuarioId,
      alvo: dto.alvo,
      alvoId: dto.alvoId,
      motivo: dto.motivo,
      descricao: dto.descricao,
    });
  }

  async listarMinhas(
    usuarioId: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<MinhaDenunciaProjetada>> {
    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.repo.listarPorDenunciante(usuarioId, skip, porPagina),
      this.repo.contarPorDenunciante(usuarioId),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  private async validarAlvo(
    usuarioId: string,
    alvo: AlvoDenuncia,
    alvoId: string,
  ): Promise<void> {
    if (alvo === AlvoDenuncia.PERFIL_FORNECEDOR) {
      // PERFIL_FORNECEDOR: só fornecedor APROVADO; não pode denunciar a si mesmo.
      const perfil = await this.repo.buscarPerfilFornecedor(alvoId);
      if (!perfil) {
        throw new NotFoundException('Alvo não encontrado');
      }
      if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
        throw new NotFoundException('Alvo não encontrado');
      }
      if (perfil.usuarioId === usuarioId) {
        throw new NotFoundException('Alvo não encontrado');
      }
      return;
    }

    if (alvo === AlvoDenuncia.AVALIACAO) {
      // AVALIACAO: avaliação visível de fornecedor aprovado; não pode denunciar a própria.
      const avaliacao = await this.repo.buscarAvaliacao(alvoId);
      if (!avaliacao) {
        throw new NotFoundException('Alvo não encontrado');
      }
      if (avaliacao.ocultadaEm !== null) {
        throw new NotFoundException('Alvo não encontrado');
      }
      if (
        avaliacao.contratacao.perfilFornecedor.statusAprovacao !==
        StatusAprovacaoFornecedor.APROVADO
      ) {
        throw new NotFoundException('Alvo não encontrado');
      }

      const autorUsuarioId =
        avaliacao.autor === PapelAvaliacao.ORGANIZADOR
          ? avaliacao.contratacao.evento.organizadorId
          : avaliacao.contratacao.perfilFornecedor.usuarioId;

      if (autorUsuarioId === usuarioId) {
        throw new NotFoundException('Alvo não encontrado');
      }
      return;
    }

    if (alvo === AlvoDenuncia.MENSAGEM) {
      // MENSAGEM: só de conversa da qual o denunciante participa e que não seja dele.
      const mensagem = await this.repo.buscarMensagem(alvoId);
      if (!mensagem) {
        throw new NotFoundException('Alvo não encontrado');
      }
      if (mensagem.ocultadaEm !== null) {
        throw new NotFoundException('Alvo não encontrado');
      }

      const organizadorId = mensagem.solicitacao.evento.organizadorId;
      const fornecedorUsuarioId = mensagem.solicitacao.perfilFornecedor.usuarioId;
      const participa =
        usuarioId === organizadorId || usuarioId === fornecedorUsuarioId;

      if (!participa) {
        throw new NotFoundException('Alvo não encontrado');
      }
      if (mensagem.autorId === usuarioId) {
        throw new NotFoundException('Alvo não encontrado');
      }
      return;
    }

    throw new NotFoundException('Alvo não encontrado');
  }
}
