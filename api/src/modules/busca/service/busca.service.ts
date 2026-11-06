import { Injectable } from '@nestjs/common';
import { BuscaRepository, type LinhaBusca } from '../repository/busca.repository';

export interface ResultadoBuscaGlobal {
  fornecedores: LinhaBusca[];
  agora: Array<LinhaBusca & { fornecedorId: string }>;
  eventos: LinhaBusca[];
  pedidos: LinhaBusca[];
  conversas: LinhaBusca[];
}

@Injectable()
export class BuscaService {
  constructor(private readonly repository: BuscaRepository) {}

  /** Resultados agrupados, no máximo 5 por grupo, só do que o perfil de quem busca pode ver. */
  async buscar(usuario: { id: string; perfil: string }, q: string): Promise<ResultadoBuscaGlobal> {
    if (usuario.perfil === 'ADMIN') {
      return { fornecedores: await this.repository.fornecedores(q, true), agora: [], eventos: [], pedidos: [], conversas: [] };
    }
    const organizador = usuario.perfil === 'ORGANIZADOR';
    const perfil = organizador ? 'ORGANIZADOR' : 'FORNECEDOR';
    const [fornecedores, agora, eventos, pedidos, conversas] = await Promise.all([
      organizador ? this.repository.fornecedores(q, false) : Promise.resolve([]),
      organizador ? this.repository.itensAgora(q) : Promise.resolve([]),
      organizador ? this.repository.eventosDoOrganizador(usuario.id, q) : Promise.resolve([]),
      this.repository.pedidos(usuario.id, perfil, q, false),
      this.repository.pedidos(usuario.id, perfil, q, true),
    ]);
    return { fornecedores, agora, eventos, pedidos, conversas };
  }
}
