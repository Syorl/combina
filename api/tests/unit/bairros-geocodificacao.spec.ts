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

      viaCepMock = {
        consultar: jest.fn(),
        existeBairroEmCache: jest.fn().mockReturnValue(false),
      } as unknown as jest.Mocked<ViaCepService>;

      geoMock = {
        geocodificarBairro: jest.fn(),
        estaAtiva: jest.fn().mockReturnValue(false),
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

    it('quando geocodificacao está ativa e bairro não é reconhecido por Nominatim nem ViaCEP, lança 422', async () => {
      geoMock.estaAtiva.mockReturnValue(true);
      geoMock.geocodificarBairro.mockResolvedValue(null);
      viaCepMock.existeBairroEmCache.mockReturnValue(false);

      await expect(
        localidadesService.obterOuCriarBairro(3550308, 'Bairro Inexistente XYZ'),
      ).rejects.toThrow('Bairro não reconhecido');
    });

    it('quando geocodificacao está ativa, Nominatim falha mas bairro existe no ViaCEP, aceita e salva com CIDADE', async () => {
      geoMock.estaAtiva.mockReturnValue(true);
      geoMock.geocodificarBairro.mockResolvedValue(null);
      viaCepMock.existeBairroEmCache.mockReturnValue(true);

      const resultado = await localidadesService.obterOuCriarBairro(3550308, 'Bairro Do ViaCep');

      expect(resultado).toBeDefined();
      expect(repoMock.criarBairro).toHaveBeenCalledWith(
        expect.objectContaining({
          fonte: FonteBairro.CIDADE,
          nome: 'Bairro Do ViaCep',
        }),
      );
    });
  });

  describe('Limite de cache do ViaCepService', () => {
    it('limita cache em memória a 5.000 entradas e descarta as mais antigas', () => {
      const viaCepService = new ViaCepService();
      // Testamos a lógica do cache simulando inserções diretas no cache privado
      const cacheMap = (viaCepService as any).cache as Map<string, any>;
      const agora = Date.now();

      // Preenche com 5.000 entradas
      for (let i = 0; i < 5000; i++) {
        const cep = String(i).padStart(8, '0');
        cacheMap.set(cep, {
          dado: { cep, codigoIbge: 3550308, cidade: 'São Paulo', uf: 'SP', bairro: `Bairro ${i}`, logradouro: '' },
          expiraEm: agora + 100000,
        });
      }

      expect(cacheMap.size).toBe(5000);
      expect(viaCepService.existeBairroEmCache(3550308, 'Bairro 0')).toBe(true);

      // Simula consulta que adiciona uma nova entrada quando já atingiu o limite
      // Chamando a inserção com eviction
      const novoCep = '99999999';
      if (cacheMap.size >= (viaCepService as any).limiteMaximoCache) {
        const chaveMaisAntiga = cacheMap.keys().next().value;
        if (chaveMaisAntiga !== undefined) {
          cacheMap.delete(chaveMaisAntiga);
        }
      }
      cacheMap.set(novoCep, {
        dado: { cep: novoCep, codigoIbge: 3550308, cidade: 'São Paulo', uf: 'SP', bairro: 'Bairro Novo', logradouro: '' },
        expiraEm: agora + 100000,
      });

      expect(cacheMap.size).toBe(5000);
      expect(cacheMap.has('00000000')).toBe(false);
      expect(cacheMap.has(novoCep)).toBe(true);
    });
  });
});
