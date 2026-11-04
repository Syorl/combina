import { ConfigService } from '@nestjs/config';
import { FonteBairro } from '../../src/generated/prisma/client';
import { LocalidadesRepository } from '../../src/modules/localidades/repository/localidades.repository';
import { GeocodificacaoService } from '../../src/modules/localidades/service/geocodificacao.service';
import { LocalidadesService } from '../../src/modules/localidades/service/localidades.service';
import { NominatimLimitadorService } from '../../src/modules/localidades/service/nominatim-limitador.service';
import { ViaCepService } from '../../src/modules/localidades/service/via-cep.service';

describe('Limitador de Taxa e Geocodificação de Bairros (Unitário)', () => {
  describe('NominatimLimitadorService (1 req/s com fila)', () => {
    let limitador: NominatimLimitadorService;

    beforeEach(() => {
      limitador = new NominatimLimitadorService();
    });

    it('deve espaçar execuções simultâneas pelo intervalo mínimo configurado', async () => {
      // Configura intervalo para 100ms para teste rápido e determinístico
      limitador.definirIntervaloMinimo(100);

      const timestamps: number[] = [];
      const tarefa1 = limitador.executarComLimite(async () => {
        timestamps.push(Date.now());
        return 'res1';
      });

      const tarefa2 = limitador.executarComLimite(async () => {
        timestamps.push(Date.now());
        return 'res2';
      });

      const [r1, r2] = await Promise.all([tarefa1, tarefa2]);

      expect(r1).toBe('res1');
      expect(r2).toBe('res2');
      expect(timestamps).toHaveLength(2);
      expect(timestamps[1] - timestamps[0]).toBeGreaterThanOrEqual(90);
    });

    it('não deve travar a fila se uma tarefa anterior lançar erro', async () => {
      limitador.definirIntervaloMinimo(20);

      const tarefaComErro = limitador.executarComLimite(async () => {
        throw new Error('Falha simulada');
      });

      const tarefaComSucesso = limitador.executarComLimite(async () => {
        return 'sucesso';
      });

      await expect(tarefaComErro).rejects.toThrow('Falha simulada');
      const resultado = await tarefaComSucesso;
      expect(resultado).toBe('sucesso');
    });

    it('mantém intervalo padrão de 1000ms', () => {
      expect(limitador.obterIntervaloMinimo()).toBe(1000);
    });
  });

  describe('Fallback de Geocodificação em LocalidadesService', () => {
    let localidadesService: LocalidadesService;
    let repoMock: jest.Mocked<LocalidadesRepository>;
    let viaCepMock: jest.Mocked<ViaCepService>;
    let geoMock: jest.Mocked<GeocodificacaoService>;

    const municipioMock = {
      codigoIbge: 3550308,
      nome: 'São Paulo',
      uf: 'SP',
      latitude: -23.55052,
      longitude: -46.633308,
      capital: true,
      nomeBusca: 'sao paulo',
    } as any;

    beforeEach(() => {
      repoMock = {
        buscarPorCodigo: jest.fn().mockResolvedValue(municipioMock),
        buscarBairroPorNomeBusca: jest.fn().mockResolvedValue(null),
        criarBairro: jest.fn().mockImplementation((dados) => Promise.resolve({ id: 'bairro-uuid', ...dados })),
      } as unknown as jest.Mocked<LocalidadesRepository>;

      viaCepMock = {} as unknown as jest.Mocked<ViaCepService>;

      geoMock = {
        geocodificarBairro: jest.fn(),
      } as unknown as jest.Mocked<GeocodificacaoService>;

      localidadesService = new LocalidadesService(repoMock, viaCepMock, geoMock);
    });

    it('quando Nominatim encontra coordenadas, salva com fonte NOMINATIM e coordenadas encontradas', async () => {
      geoMock.geocodificarBairro.mockResolvedValue({
        latitude: -23.5614,
        longitude: -46.6558,
      });

      const resultado = await localidadesService.obterOuCriarBairro(3550308, 'Cerqueira César');

      expect(resultado).toBeDefined();
      expect(repoMock.criarBairro).toHaveBeenCalledWith({
        municipioId: 3550308,
        nome: 'Cerqueira César',
        nomeBusca: 'cerqueira cesar',
        latitude: -23.5614,
        longitude: -46.6558,
        fonte: FonteBairro.NOMINATIM,
      });
    });

    it('quando Nominatim falha (retorna null), faz fallback para centro da cidade com fonte CIDADE', async () => {
      geoMock.geocodificarBairro.mockResolvedValue(null);

      const resultado = await localidadesService.obterOuCriarBairro(3550308, 'Bairro Desconhecido');

      expect(resultado).toBeDefined();
      expect(repoMock.criarBairro).toHaveBeenCalledWith({
        municipioId: 3550308,
        nome: 'Bairro Desconhecido',
        nomeBusca: 'bairro desconhecido',
        latitude: -23.55052,
        longitude: -46.633308,
        fonte: FonteBairro.CIDADE,
      });
    });

    it('quando bairro já existe previamente, retorna o existente sem chamar geocodificação', async () => {
      const existente = {
        id: 'existente-id',
        municipioId: 3550308,
        nome: 'Pinheiros',
        nomeBusca: 'pinheiros',
        latitude: -23.56,
        longitude: -46.69,
        fonte: FonteBairro.NOMINATIM,
      } as any;
      repoMock.buscarBairroPorNomeBusca.mockResolvedValue(existente);

      const resultado = await localidadesService.obterOuCriarBairro(3550308, 'Pinheiros');

      expect(resultado).toEqual(existente);
      expect(geoMock.geocodificarBairro).not.toHaveBeenCalled();
      expect(repoMock.criarBairro).not.toHaveBeenCalled();
    });
  });
});
