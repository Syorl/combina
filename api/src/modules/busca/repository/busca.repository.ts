import { Injectable, Logger } from '@nestjs/common';
import { StatusAprovacaoFornecedor, StatusEvento } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const LIMITE_POR_GRUPO = 5;

export interface LinhaBusca {
  id: string;
  titulo: string;
  detalhe: string;
}

const contem = (q: string) => ({ contains: q, mode: 'insensitive' as const });
const dia = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : 'Sem data');

/** Consultas da busca global. Cada método já recebe o dono (usuário logado) e filtra por ele: nada vem de ids do cliente. */
@Injectable()
export class BuscaRepository {
  private readonly logger = new Logger(BuscaRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Fornecedores aprovados (qualquer status para o admin) por nome, cidade ou título de serviço. */
  async fornecedores(q: string, todosOsStatus: boolean): Promise<LinhaBusca[]> {
    const linhas = await this.prisma.perfilFornecedor.findMany({
      where: {
        ...(todosOsStatus ? {} : { statusAprovacao: StatusAprovacaoFornecedor.APROVADO }),
        OR: [{ nomeComercial: contem(q) }, { cidade: contem(q) }, { servicos: { some: { ativo: true, titulo: contem(q) } } }],
      },
      select: { id: true, nomeComercial: true, cidade: true, uf: true },
      orderBy: { nomeComercial: 'asc' },
      take: LIMITE_POR_GRUPO,
    });
    return linhas.map((f) => ({ id: f.id, titulo: f.nomeComercial, detalhe: `${f.cidade}/${f.uf}` }));
  }

  /** Itens do Combina Agora. O modelo só existe depois da f8: sem ele (ou com qualquer falha) devolve vazio. */
  async itensAgora(q: string): Promise<Array<LinhaBusca & { fornecedorId: string }>> {
    const delegate = (this.prisma as unknown as Record<string, { findMany?: (args: unknown) => Promise<unknown> } | undefined>)['itemAgora'];
    if (!delegate?.findMany) return [];
    try {
      const linhas = (await delegate.findMany({
        where: { ativo: true, nome: contem(q), perfilFornecedor: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO } },
        select: { id: true, nome: true, perfilFornecedorId: true, perfilFornecedor: { select: { nomeComercial: true } } },
        orderBy: { nome: 'asc' },
        take: LIMITE_POR_GRUPO,
      })) as Array<{ id: string; nome: string; perfilFornecedorId: string; perfilFornecedor: { nomeComercial: string } }>;
      return linhas.map((i) => ({ id: i.id, fornecedorId: i.perfilFornecedorId, titulo: i.nome, detalhe: i.perfilFornecedor.nomeComercial }));
    } catch (erro) {
      this.logger.warn(`Busca no Agora indisponível: ${(erro as Error).message}`);
      return [];
    }
  }

  async eventosDoOrganizador(organizadorId: string, q: string): Promise<LinhaBusca[]> {
    const linhas = await this.prisma.evento.findMany({
      where: { organizadorId, status: StatusEvento.ATIVO, nome: contem(q) },
      select: { id: true, nome: true, data: true, cidade: true },
      orderBy: { atualizadoEm: 'desc' },
      take: LIMITE_POR_GRUPO,
    });
    return linhas.map((e) => ({ id: e.id, titulo: e.nome, detalhe: `${dia(e.data)}${e.cidade ? ` · ${e.cidade}` : ''}` }));
  }

  /** Pedidos (solicitações) do organizador (dono do evento) ou do fornecedor (dono do perfil), por evento ou pela outra parte. */
  async pedidos(usuarioId: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR', q: string, apenasComConversa: boolean): Promise<LinhaBusca[]> {
    const dono = perfil === 'ORGANIZADOR' ? { evento: { organizadorId: usuarioId } } : { perfilFornecedor: { usuarioId } };
    const linhas = await this.prisma.solicitacao.findMany({
      where: {
        ...dono,
        ...(apenasComConversa ? { mensagens: { some: {} } } : {}),
        OR: [
          { evento: { nome: contem(q) } },
          perfil === 'ORGANIZADOR' ? { perfilFornecedor: { nomeComercial: contem(q) } } : { evento: { organizador: { nome: contem(q) } } },
        ],
      },
      select: { id: true, evento: { select: { nome: true, organizador: { select: { nome: true } } } }, perfilFornecedor: { select: { nomeComercial: true } } },
      orderBy: { atualizadoEm: 'desc' },
      take: LIMITE_POR_GRUPO,
    });
    return linhas.map((s) => ({ id: s.id, titulo: s.evento.nome, detalhe: perfil === 'ORGANIZADOR' ? s.perfilFornecedor.nomeComercial : s.evento.organizador.nome }));
  }
}
