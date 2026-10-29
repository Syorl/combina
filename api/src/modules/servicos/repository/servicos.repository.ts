import { Injectable } from '@nestjs/common';
import { Prisma, type Servico } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class ServicosRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.ServicoUncheckedCreateInput): Promise<Servico> {
    return this.prisma.servico.create({ data: dados });
  }

  buscarPorId(id: string): Promise<Servico | null> {
    return this.prisma.servico.findUnique({ where: { id } });
  }

  listarPorPerfilFornecedor(perfilFornecedorId: string): Promise<Servico[]> {
    return this.prisma.servico.findMany({
      where: { perfilFornecedorId },
      orderBy: { criadoEm: 'desc' },
    });
  }

  atualizar(id: string, dados: Prisma.ServicoUpdateInput): Promise<Servico> {
    return this.prisma.servico.update({
      where: { id },
      data: dados,
    });
  }
}
