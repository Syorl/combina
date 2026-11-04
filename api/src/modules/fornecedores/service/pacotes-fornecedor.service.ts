import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Pacote } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { AtualizarPacoteDto } from '../dto/atualizar-pacote.dto';
import type { CriarPacoteDto } from '../dto/criar-pacote.dto';

export const LIMITE_MAXIMO_PACOTES = 10;

@Injectable()
export class PacotesFornecedorService {
  constructor(private readonly prisma: PrismaService) {}

  private async obterPerfilOuFalhar(usuarioId: string) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
      select: { id: true },
    });
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }
    return perfil;
  }

  async listarPorFornecedor(usuarioId: string): Promise<Pacote[]> {
    const perfil = await this.obterPerfilOuFalhar(usuarioId);
    return this.prisma.pacote.findMany({
      where: { perfilFornecedorId: perfil.id },
      orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  async criar(usuarioId: string, dto: CriarPacoteDto): Promise<Pacote> {
    const perfil = await this.obterPerfilOuFalhar(usuarioId);

    const totalAtual = await this.prisma.pacote.count({
      where: { perfilFornecedorId: perfil.id },
    });

    if (totalAtual >= LIMITE_MAXIMO_PACOTES) {
      throw new BadRequestException(`Limite máximo de ${LIMITE_MAXIMO_PACOTES} pacotes atingido.`);
    }

    if (
      dto.convidadosMin !== undefined &&
      dto.convidadosMax !== undefined &&
      dto.convidadosMax < dto.convidadosMin
    ) {
      throw new BadRequestException('convidadosMax não pode ser menor que convidadosMin.');
    }

    return this.prisma.pacote.create({
      data: {
        perfilFornecedorId: perfil.id,
        nome: dto.nome.trim(),
        descricao: dto.descricao.trim(),
        precoAPartirDe: dto.precoAPartirDe,
        convidadosMin: dto.convidadosMin,
        convidadosMax: dto.convidadosMax,
        itensInclusos: dto.itensInclusos ?? [],
        ativo: dto.ativo ?? true,
        ordem: dto.ordem ?? 0,
      },
    });
  }

  async buscarPorId(usuarioId: string, pacoteId: string): Promise<Pacote> {
    const perfil = await this.obterPerfilOuFalhar(usuarioId);
    const pacote = await this.prisma.pacote.findUnique({
      where: { id: pacoteId },
    });

    if (!pacote || pacote.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pacote não encontrado.');
    }

    return pacote;
  }

  async atualizar(usuarioId: string, pacoteId: string, dto: AtualizarPacoteDto): Promise<Pacote> {
    const perfil = await this.obterPerfilOuFalhar(usuarioId);
    const pacote = await this.prisma.pacote.findUnique({
      where: { id: pacoteId },
    });

    if (!pacote || pacote.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pacote não encontrado.');
    }

    const convidadosMin = dto.convidadosMin !== undefined ? dto.convidadosMin : pacote.convidadosMin;
    const convidadosMax = dto.convidadosMax !== undefined ? dto.convidadosMax : pacote.convidadosMax;

    if (
      convidadosMin !== null &&
      convidadosMin !== undefined &&
      convidadosMax !== null &&
      convidadosMax !== undefined &&
      convidadosMax < convidadosMin
    ) {
      throw new BadRequestException('convidadosMax não pode ser menor que convidadosMin.');
    }

    return this.prisma.pacote.update({
      where: { id: pacoteId },
      data: {
        nome: dto.nome !== undefined ? dto.nome.trim() : undefined,
        descricao: dto.descricao !== undefined ? dto.descricao.trim() : undefined,
        precoAPartirDe: dto.precoAPartirDe !== undefined ? dto.precoAPartirDe : undefined,
        convidadosMin: dto.convidadosMin !== undefined ? dto.convidadosMin : undefined,
        convidadosMax: dto.convidadosMax !== undefined ? dto.convidadosMax : undefined,
        itensInclusos: dto.itensInclusos !== undefined ? dto.itensInclusos : undefined,
        ativo: dto.ativo !== undefined ? dto.ativo : undefined,
        ordem: dto.ordem !== undefined ? dto.ordem : undefined,
      },
    });
  }

  async remover(usuarioId: string, pacoteId: string): Promise<void> {
    const perfil = await this.obterPerfilOuFalhar(usuarioId);
    const pacote = await this.prisma.pacote.findUnique({
      where: { id: pacoteId },
    });

    if (!pacote || pacote.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pacote não encontrado.');
    }

    await this.prisma.pacote.delete({
      where: { id: pacoteId },
    });
  }

  async listarPublicos(perfilFornecedorId: string): Promise<Pacote[]> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { id: perfilFornecedorId },
      select: { id: true },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado.');
    }

    return this.prisma.pacote.findMany({
      where: {
        perfilFornecedorId,
        ativo: true,
      },
      orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
    });
  }
}
