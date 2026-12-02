import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LIMITE_MOODBOARD, MoodboardService } from '../../src/modules/moodboard/service/moodboard.service';
import type { MoodboardRepository } from '../../src/modules/moodboard/repository/moodboard.repository';

function repoFalso(sobrescrever: Partial<Record<keyof MoodboardRepository, jest.Mock>> = {}) {
  return {
    buscarEvento: jest.fn().mockResolvedValue({ id: 'ev', nome: 'Evento', organizadorId: 'dono' }),
    ehMembroAtivo: jest.fn().mockResolvedValue(false),
    buscarFotoPublica: jest.fn().mockResolvedValue({ id: 'foto' }),
    contar: jest.fn().mockResolvedValue(0),
    adicionar: jest.fn(),
    listarItens: jest.fn().mockResolvedValue([]),
    buscarItem: jest.fn().mockResolvedValue({ id: 'item', eventoId: 'outro-evento' }),
    buscarSolicitacao: jest.fn(),
    ...sobrescrever,
  } as unknown as MoodboardRepository;
}

describe('MoodboardService', () => {
  it('quem não é dono nem equipe ativa recebe 404 ao ver', async () => {
    await expect(new MoodboardService(repoFalso()).ver('estranho', 'ev')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('equipe ativa vê sem poder editar', async () => {
    const r = await new MoodboardService(repoFalso({ ehMembroAtivo: jest.fn().mockResolvedValue(true) })).ver('membro', 'ev');
    expect(r.podeEditar).toBe(false);
  });

  it('não salva foto que não é pública', async () => {
    const s = new MoodboardService(repoFalso({ buscarFotoPublica: jest.fn().mockResolvedValue(null) }));
    await expect(s.salvar('dono', 'ev', 'foto')).rejects.toBeInstanceOf(NotFoundException);
  });

  it(`respeita o limite de ${LIMITE_MOODBOARD} fotos`, async () => {
    const s = new MoodboardService(repoFalso({ contar: jest.fn().mockResolvedValue(LIMITE_MOODBOARD) }));
    await expect(s.salvar('dono', 'ev', 'foto')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('item de outro evento não pode ser alterado pela rota deste evento', async () => {
    await expect(new MoodboardService(repoFalso()).atualizarNota('dono', 'ev', 'item', 'oi')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('fornecedor só vê pela solicitação dele e com o moodboard anexado', async () => {
    const solicitacao = { id: 's', eventoId: 'ev', moodboardAnexado: false, evento: { organizadorId: 'dono' }, perfilFornecedor: { usuarioId: 'forn' } };
    const semAnexo = new MoodboardService(repoFalso({ buscarSolicitacao: jest.fn().mockResolvedValue(solicitacao) }));
    await expect(semAnexo.verPelaSolicitacao('forn', 's')).rejects.toBeInstanceOf(NotFoundException);
    const comAnexo = new MoodboardService(repoFalso({ buscarSolicitacao: jest.fn().mockResolvedValue({ ...solicitacao, moodboardAnexado: true }) }));
    await expect(comAnexo.verPelaSolicitacao('outro-forn', 's')).rejects.toBeInstanceOf(NotFoundException);
    await expect(comAnexo.verPelaSolicitacao('forn', 's')).resolves.toMatchObject({ podeEditar: false });
  });
});
