import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { FotoPortfolio } from '../../../generated/prisma/client';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import type { AtualizarFotoDto, EnviarFotoDto } from '../dto/portfolio.dto';
import { LIMITE_FOTOS, PortfolioRepository } from '../repository/portfolio.repository';
import { ArmazenamentoService } from './armazenamento.service';
import { detectarTipo, processarImagem, TAMANHO_MAXIMO_BYTES } from './imagem';

const URL_BASE = '/arquivos/portfolio';

export interface FotoDoDono {
  id: string;
  url: string;
  urlMiniatura: string;
  largura: number;
  altura: number;
  descricaoAlt: string | null;
  tipoEvento: string | null;
  ordem: number;
  /** Aparece na loja pública: tem descrição e o perfil está aprovado. */
  publicada: boolean;
}

@Injectable()
export class PortfolioService {
  constructor(
    private readonly repo: PortfolioRepository,
    private readonly armazenamento: ArmazenamentoService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async perfilDe(usuarioId: string) {
    const perfil = await this.repo.buscarPerfilPorUsuario(usuarioId);
    if (!perfil) throw new NotFoundException('Crie o perfil da sua loja antes de enviar fotos');
    return perfil;
  }

  private paraDono(f: FotoPortfolio, aprovado: boolean): FotoDoDono {
    return {
      id: f.id,
      url: `${URL_BASE}/${f.arquivo}`,
      urlMiniatura: `${URL_BASE}/${f.miniatura}`,
      largura: f.largura,
      altura: f.altura,
      descricaoAlt: f.descricaoAlt,
      tipoEvento: f.tipoEvento,
      ordem: f.ordem,
      publicada: aprovado && Boolean(f.descricaoAlt),
    };
  }

  async listar(usuarioId: string): Promise<{ limite: number; fotos: FotoDoDono[] }> {
    const perfil = await this.perfilDe(usuarioId);
    const fotos = await this.repo.listarDoPerfil(perfil.id);
    const aprovado = PortfolioRepository.aprovado(perfil.statusAprovacao);
    return { limite: LIMITE_FOTOS, fotos: fotos.map((f) => this.paraDono(f, aprovado)) };
  }

  async enviar(usuarioId: string, arquivo: Express.Multer.File | undefined, dto: EnviarFotoDto): Promise<FotoDoDono> {
    const perfil = await this.perfilDe(usuarioId);
    if (!arquivo || arquivo.size === 0) throw new BadRequestException('Envie uma imagem no campo "arquivo"');
    if (arquivo.size > TAMANHO_MAXIMO_BYTES) throw new BadRequestException('A imagem deve ter no máximo 5 MB');
    if (!detectarTipo(arquivo.buffer)) {
      throw new UnsupportedMediaTypeException('Formato não aceito. Envie uma imagem JPG, PNG ou WebP');
    }
    if ((await this.repo.contar(perfil.id)) >= LIMITE_FOTOS) {
      throw new ConflictException(`O portfólio aceita até ${LIMITE_FOTOS} fotos`);
    }

    let processada;
    try {
      processada = await processarImagem(arquivo.buffer);
    } catch {
      // Cabeçalho válido mas conteúdo corrompido ou grande demais.
      throw new UnsupportedMediaTypeException('Não foi possível ler a imagem. Tente outro arquivo');
    }

    const nomePrincipal = this.armazenamento.novoNome();
    const nomeMiniatura = this.armazenamento.novoNome();
    await this.armazenamento.gravar(nomePrincipal, processada.principal);
    await this.armazenamento.gravar(nomeMiniatura, processada.miniatura);
    try {
      const foto = await this.repo.criar({
        perfilFornecedorId: perfil.id,
        arquivo: nomePrincipal,
        miniatura: nomeMiniatura,
        largura: processada.largura,
        altura: processada.altura,
        descricaoAlt: dto.descricaoAlt || null,
        tipoEvento: dto.tipoEvento || null,
        ordem: await this.repo.proximaOrdem(perfil.id),
      });
      await this.auditoria.registrar({ acao: 'PORTFOLIO_FOTO_ENVIADA', atorId: usuarioId, alvoTipo: 'foto_portfolio', alvoId: foto.id });
      return this.paraDono(foto, PortfolioRepository.aprovado(perfil.statusAprovacao));
    } catch (erro) {
      await this.armazenamento.apagar(nomePrincipal, nomeMiniatura);
      throw erro;
    }
  }

  async atualizar(usuarioId: string, id: string, dto: AtualizarFotoDto): Promise<FotoDoDono> {
    const perfil = await this.perfilDe(usuarioId);
    const foto = await this.repo.buscarDoPerfil(id, perfil.id);
    if (!foto) throw new NotFoundException('Foto não encontrada');
    const atualizada = await this.repo.atualizar(id, {
      ...(dto.descricaoAlt !== undefined && { descricaoAlt: dto.descricaoAlt || null }),
      ...(dto.tipoEvento !== undefined && { tipoEvento: dto.tipoEvento || null }),
      ...(dto.ordem !== undefined && { ordem: dto.ordem }),
    });
    return this.paraDono(atualizada, PortfolioRepository.aprovado(perfil.statusAprovacao));
  }

  async remover(usuarioId: string, id: string): Promise<void> {
    const perfil = await this.perfilDe(usuarioId);
    const foto = await this.repo.buscarDoPerfil(id, perfil.id);
    if (!foto) throw new NotFoundException('Foto não encontrada');
    await this.repo.excluir(id);
    await this.armazenamento.apagar(foto.arquivo, foto.miniatura);
    await this.auditoria.registrar({ acao: 'PORTFOLIO_FOTO_REMOVIDA', atorId: usuarioId, alvoTipo: 'foto_portfolio', alvoId: id });
  }

  /** Define a ordem: `ids` precisa conter exatamente as fotos do fornecedor, sem faltar nem sobrar. */
  async reordenar(usuarioId: string, ids: string[]): Promise<{ limite: number; fotos: FotoDoDono[] }> {
    const perfil = await this.perfilDe(usuarioId);
    const atuais = await this.repo.listarDoPerfil(perfil.id);
    const conjunto = new Set(atuais.map((f) => f.id));
    if (ids.length !== atuais.length || !ids.every((id) => conjunto.has(id))) {
      throw new BadRequestException('A lista deve conter exatamente as suas fotos, sem repetir nem faltar');
    }
    await this.repo.definirOrdem(perfil.id, ids);
    return this.listar(usuarioId);
  }

  /**
   * Decide se `nome` pode ser servido. Pública: foto com descrição de fornecedor aprovado e não bloqueado.
   * O dono enxerga também as pendentes. Qualquer outro caso é "não existe" (404).
   */
  async podeServir(nome: string, usuarioId: string | undefined): Promise<boolean> {
    if (!this.armazenamento.nomeValido(nome)) return false;
    const foto = await this.repo.buscarPorArquivo(nome);
    if (!foto) return false;
    const perfil = foto.perfilFornecedor;
    if (usuarioId && perfil.usuarioId === usuarioId) return true;
    return PortfolioRepository.aprovado(perfil.statusAprovacao) && !perfil.usuario.bloqueadoEm && Boolean(foto.descricaoAlt);
  }

  async publicasDoPerfil(perfilId: string) {
    const fotos = await this.repo.listarPublicas(perfilId);
    return fotos.map((f) => ({
      id: f.id,
      url: `${URL_BASE}/${f.arquivo}`,
      urlMiniatura: `${URL_BASE}/${f.miniatura}`,
      largura: f.largura,
      altura: f.altura,
      descricaoAlt: f.descricaoAlt as string,
      tipoEvento: f.tipoEvento,
    }));
  }
}
