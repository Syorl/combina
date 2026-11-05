import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
  StatusAprovacaoFornecedor,
  TipoNotificacao,
  type PerfilFornecedor,
} from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { PortfolioService } from '../../portfolio/service/portfolio.service';
import { LocalidadesService } from '../../localidades/service/localidades.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AtualizarPerfilFornecedorDto } from '../dto/atualizar-perfil-fornecedor.dto';
import { FiltroAdminFornecedoresDto } from '../dto/filtro-admin-fornecedores.dto';
import { FiltroMarketplaceDto } from '../dto/filtro-marketplace.dto';
import { FiltroPublicoFornecedoresDto } from '../dto/filtro-publico-fornecedores.dto';
import {
  FornecedoresRepository,
  type AvaliacaoPublicaItem,
  type FotoPortfolioPublica,
  type FornecedorPublico,
  type VitrinePublicaItem,
} from '../repository/fornecedores.repository';

@Injectable()
export class FornecedoresService {
  constructor(
    private readonly fornecedores: FornecedoresRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
    private readonly portfolio: PortfolioService,
    private readonly localidades: LocalidadesService,
  ) {}

  async atualizarMeuPerfil(usuarioId: string, dto: AtualizarPerfilFornecedorDto): Promise<PerfilFornecedor> {
    const municipio = await this.localidades.buscarPorCodigo(dto.municipioId);
    const existente = await this.fornecedores.buscarPorUsuarioId(usuarioId);

    let bairroId: string | null | undefined = undefined;
    if (dto.bairroId !== undefined) {
      if (dto.bairroId) {
        const b = await this.localidades.buscarBairroPorId(dto.bairroId);
        bairroId = b.id;
      } else {
        bairroId = null;
      }
    } else if (dto.bairro !== undefined) {
      if (dto.bairro && dto.bairro.trim().length > 0) {
        const b = await this.localidades.obterOuCriarBairro(municipio.codigoIbge, dto.bairro);
        bairroId = b.id;
      } else {
        bairroId = null;
      }
    }

    if (!existente) {
      return this.fornecedores.criar({
        usuarioId,
        nomeComercial: dto.nomeComercial,
        descricao: dto.descricao,
        municipioId: municipio.codigoIbge,
        cidade: municipio.nome,
        uf: municipio.uf,
        raioAtendimentoKm: dto.raioAtendimentoKm ?? 30,
        bairroId: bairroId ?? null,
        telefone: dto.telefone,
        capacidadePorDia: dto.capacidadePorDia ?? 1,
        disponivelHoje: dto.disponivelHoje ?? true,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });
    }

    if (existente.statusAprovacao === StatusAprovacaoFornecedor.SUSPENSO) {
      throw new ForbiddenException('Fornecedor suspenso não pode alterar seu perfil');
    }

    const novoStatus =
      existente.statusAprovacao === StatusAprovacaoFornecedor.REJEITADO
        ? StatusAprovacaoFornecedor.PENDENTE
        : existente.statusAprovacao;

    return this.fornecedores.atualizar(existente.id, {
      nomeComercial: dto.nomeComercial,
      descricao: dto.descricao,
      municipioId: municipio.codigoIbge,
      cidade: municipio.nome,
      uf: municipio.uf,
      raioAtendimentoKm: dto.raioAtendimentoKm ?? existente.raioAtendimentoKm,
      ...(bairroId !== undefined && { bairroId }),
      telefone: dto.telefone,
      capacidadePorDia: dto.capacidadePorDia ?? existente.capacidadePorDia,
      disponivelHoje: dto.disponivelHoje !== undefined ? dto.disponivelHoje : existente.disponivelHoje,
      statusAprovacao: novoStatus,
      ...(existente.statusAprovacao === StatusAprovacaoFornecedor.REJEITADO && { motivoStatus: null }),
    });
  }

  async buscarMeuPerfil(usuarioId: string): Promise<PerfilFornecedor> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }
    return perfil;
  }

  async listarMarketplace(filtro: FiltroMarketplaceDto, usuarioId?: string): Promise<RespostaPaginada<FornecedorPublico>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.fornecedores.listarMarketplace(filtro, skip, porPagina, usuarioId),
      this.fornecedores.contarMarketplace(filtro),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarPublicoPorId(id: string, usuarioId?: string): Promise<FornecedorPublico & { fotos: Awaited<ReturnType<PortfolioService['publicasDoPerfil']>> }> {
    const fornecedor = await this.fornecedores.buscarPublicoPorId(id, usuarioId);
    if (!fornecedor) {
      throw new NotFoundException('Fornecedor não encontrado');
    }
    // Só as fotos com descrição aparecem na loja pública (o perfil já é aprovado e não bloqueado aqui).
    return { ...fornecedor, fotos: await this.portfolio.publicasDoPerfil(id) };
  }

  async listarAdmin(filtro: FiltroAdminFornecedoresDto): Promise<RespostaPaginada<PerfilFornecedor>> {
    const status = filtro.status ?? StatusAprovacaoFornecedor.PENDENTE;
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.fornecedores.listarAdmin(status, skip, porPagina),
      this.fornecedores.contarAdmin(status),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async aprovar(id: string, adminId?: string): Promise<PerfilFornecedor> {
    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const atualizado = await this.fornecedores.atualizar(id, {
      statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      aprovadoEm: new Date(),
      motivoStatus: null,
    });

    await this.auditoria.registrar({ acao: 'ADMIN_FORNECEDOR_APROVADO', atorId: adminId, alvoTipo: 'perfil_fornecedor', alvoId: id });
    await this.notificacoes.notificar({
      usuarioId: perfil.usuarioId,
      tipo: TipoNotificacao.FORNECEDOR_APROVADO,
      titulo: 'Perfil aprovado',
      mensagem: 'Seu perfil de fornecedor foi aprovado! Agora você está visível no marketplace.',
      link: '/fornecedor/perfil',
    });

    return atualizado;
  }

  async verificar(id: string, adminId?: string): Promise<PerfilFornecedor> {
    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const atualizado = await this.fornecedores.marcarVerificado(id, adminId);

    await this.auditoria.registrar({
      acao: 'ADMIN_FORNECEDOR_VERIFICADO' as any,
      atorId: adminId,
      alvoTipo: 'perfil_fornecedor',
      alvoId: id,
      detalhes: { verificado: true },
    });

    await this.notificacoes.notificar({
      usuarioId: perfil.usuarioId,
      tipo: TipoNotificacao.VERIFICACAO_APROVADA,
      titulo: 'Selo Verificado aprovado!',
      mensagem: 'Parabéns! Sua documentação foi aprovada e seu selo Verificado está ativo.',
      link: '/painel/verificacao',
    });

    return atualizado;
  }

  async rejeitar(id: string, motivo: string, adminId?: string): Promise<PerfilFornecedor> {
    if (!motivo || !motivo.trim()) {
      throw new BadRequestException('Motivo da rejeição é obrigatório');
    }

    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const atualizado = await this.fornecedores.atualizar(id, {
      statusAprovacao: StatusAprovacaoFornecedor.REJEITADO,
      motivoStatus: motivo.trim(),
    });

    await this.auditoria.registrar({ acao: 'ADMIN_FORNECEDOR_REJEITADO', atorId: adminId, alvoTipo: 'perfil_fornecedor', alvoId: id });
    await this.notificacoes.notificar({
      usuarioId: perfil.usuarioId,
      tipo: TipoNotificacao.FORNECEDOR_REJEITADO,
      titulo: 'Perfil rejeitado',
      mensagem: `Seu perfil de fornecedor foi rejeitado. Motivo: ${motivo.trim()}.`,
      link: '/fornecedor/perfil',
    });

    return atualizado;
  }

  async suspender(id: string, motivo: string, adminId?: string): Promise<PerfilFornecedor> {
    if (!motivo || !motivo.trim()) {
      throw new BadRequestException('Motivo da suspensão é obrigatório');
    }

    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const atualizado = await this.fornecedores.atualizar(id, {
      statusAprovacao: StatusAprovacaoFornecedor.SUSPENSO,
      motivoStatus: motivo.trim(),
    });

    await this.auditoria.registrar({ acao: 'ADMIN_FORNECEDOR_SUSPENSO', atorId: adminId, alvoTipo: 'perfil_fornecedor', alvoId: id });
    await this.notificacoes.notificar({
      usuarioId: perfil.usuarioId,
      tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
      titulo: 'Perfil suspenso',
      mensagem: `Seu perfil de fornecedor foi suspenso. Motivo: ${motivo.trim()}.`,
      link: '/fornecedor/perfil',
    });

    return atualizado;
  }

  async listarVitrinePublica(
    filtro: FiltroPublicoFornecedoresDto,
  ): Promise<RespostaPaginada<FornecedorVitrinePublica>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = Math.min(filtro.porPagina ?? 20, 50);
    const skip = (pagina - 1) * porPagina;

    const [fornecedores, total] = await Promise.all([
      this.fornecedores.listarMarketplace(filtro, skip, porPagina, undefined),
      this.fornecedores.contarMarketplace(filtro),
    ]);

    const dados = fornecedores.map((f) => this.sanitizarParaVitrinePublica(f));

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarLojaPublica(id: string): Promise<FornecedorVitrinePublica> {
    const fornecedor = await this.buscarPublicoPorId(id, undefined);
    return this.sanitizarParaVitrinePublica(fornecedor);
  }

  async listarAvaliacoesPublicas(
    id: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<AvaliacaoPublicaItem>> {
    const fornecedor = await this.fornecedores.buscarPublicoPorId(id, undefined);
    if (!fornecedor) {
      throw new NotFoundException('Fornecedor não encontrado');
    }

    const pagina = paginacao.pagina ?? 1;
    const porPagina = Math.min(paginacao.porPagina ?? 10, 50);
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.fornecedores.listarAvaliacoesPublicas(id, skip, porPagina),
      this.fornecedores.contarAvaliacoesPublicas(id),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  listarVitrinesPublicas(): Promise<VitrinePublicaItem[]> {
    return this.fornecedores.listarVitrines();
  }

  private sanitizarParaVitrinePublica(fornecedor: FornecedorPublico): FornecedorVitrinePublica {
    return {
      id: fornecedor.id,
      nomeComercial: fornecedor.nomeComercial,
      descricao: fornecedor.descricao,
      categoria: fornecedor.servicos?.[0]?.categoria ?? null,
      cidade: fornecedor.cidade,
      uf: fornecedor.uf,
      bairro: fornecedor.bairro ?? null,
      bairroId: fornecedor.bairroId ?? null,
      raioAtendimentoKm: fornecedor.raioAtendimentoKm,
      municipioId: fornecedor.municipioId,
      logoUrl: fornecedor.logoUrl ?? null,
      capaUrl: fornecedor.capaUrl ?? null,
      verificado: fornecedor.verificado,
      respondeRapido: fornecedor.respondeRapido ?? false,
      cancelamentosPeloFornecedor: fornecedor.cancelamentosPeloFornecedor,
      notaMedia: fornecedor.notaMedia,
      totalAvaliacoes: fornecedor.totalAvaliacoes,
      precoAPartirDe: fornecedor.precoAPartirDe ?? null,
      servicos: fornecedor.servicos ?? [],
      ...(fornecedor.fotos ? { fotos: fornecedor.fotos } : {}),
    };
  }
}

export interface FornecedorVitrinePublica {
  id: string;
  nomeComercial: string;
  descricao: string;
  categoria?: CategoriaServico | null;
  cidade: string;
  uf: string;
  bairro: string | null;
  bairroId?: string | null;
  raioAtendimentoKm: number;
  municipioId: number;
  logoUrl: string | null;
  capaUrl: string | null;
  verificado: boolean;
  respondeRapido: boolean;
  cancelamentosPeloFornecedor: number;
  notaMedia: number | null;
  totalAvaliacoes: number;
  precoAPartirDe?: number | null;
  servicos: Array<{
    id: string;
    categoria: CategoriaServico;
    titulo: string;
    descricao: string;
    precoBase: Prisma.Decimal | null;
  }>;
  fotos?: FotoPortfolioPublica[];
}
