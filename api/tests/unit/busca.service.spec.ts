import { BuscaService } from '../../src/modules/busca/service/busca.service';
import type { BuscaRepository } from '../../src/modules/busca/repository/busca.repository';

function repositorio() {
  const linha = [{ id: 'x', titulo: 't', detalhe: 'd' }];
  return {
    fornecedores: jest.fn().mockResolvedValue(linha),
    itensAgora: jest.fn().mockResolvedValue([]),
    eventosDoOrganizador: jest.fn().mockResolvedValue(linha),
    pedidos: jest.fn().mockResolvedValue(linha),
  };
}

describe('BuscaService', () => {
  it('admin só busca fornecedores, de qualquer status', async () => {
    const repo = repositorio();
    const r = await new BuscaService(repo as unknown as BuscaRepository).buscar({ id: 'a', perfil: 'ADMIN' }, 'abc');
    expect(repo.fornecedores).toHaveBeenCalledWith('abc', true);
    expect(repo.eventosDoOrganizador).not.toHaveBeenCalled();
    expect(repo.pedidos).not.toHaveBeenCalled();
    expect(r.eventos).toEqual([]);
  });

  it('fornecedor não busca fornecedores, itens do Agora nem eventos', async () => {
    const repo = repositorio();
    const r = await new BuscaService(repo as unknown as BuscaRepository).buscar({ id: 'f', perfil: 'FORNECEDOR' }, 'abc');
    expect(repo.fornecedores).not.toHaveBeenCalled();
    expect(repo.itensAgora).not.toHaveBeenCalled();
    expect(repo.pedidos).toHaveBeenCalledWith('f', 'FORNECEDOR', 'abc', false);
    expect(repo.pedidos).toHaveBeenCalledWith('f', 'FORNECEDOR', 'abc', true);
    expect(r.fornecedores).toEqual([]);
    expect(r.pedidos).toHaveLength(1);
  });

  it('organizador busca só fornecedores aprovados e os próprios eventos', async () => {
    const repo = repositorio();
    await new BuscaService(repo as unknown as BuscaRepository).buscar({ id: 'o', perfil: 'ORGANIZADOR' }, 'abc');
    expect(repo.fornecedores).toHaveBeenCalledWith('abc', false);
    expect(repo.eventosDoOrganizador).toHaveBeenCalledWith('o', 'abc');
  });
});
