import { AgoraExtrasClienteController } from '../../src/modules/agora/controller/agora-extras-cliente.controller';
import { CalculadoraAgoraService } from '../../src/modules/agora/service/calculadora-agora.service';
import { InterpretadorAgoraService } from '../../src/modules/agora/service/interpretador-agora.service';

describe('AgoraExtrasClienteController (Unitário)', () => {
  let controller: AgoraExtrasClienteController;
  let calculadoraService: CalculadoraAgoraService;
  let interpretadorService: InterpretadorAgoraService;

  beforeEach(() => {
    calculadoraService = new CalculadoraAgoraService();
    interpretadorService = new InterpretadorAgoraService();
    controller = new AgoraExtrasClienteController(calculadoraService, interpretadorService);
  });

  it('GET /agora/combos deve retornar lista de combos', () => {
    const combos = controller.listarCombos();
    expect(combos).toHaveLength(5);
  });

  it('POST /agora/calcular deve delegar para calculadoraService', () => {
    const res = controller.calcular({ pessoas: 6, horas: 2 });
    expect(res.pessoas).toBe(6);
    expect(res.itens.length).toBeGreaterThan(0);
  });

  it('POST /agora/interpretar deve delegar para interpretadorService', () => {
    const res = controller.interpretar({ texto: 'pizza e cerveja pra 4 pessoas' });
    expect(res.pessoas).toBe(4);
    expect(res.categorias.length).toBe(2);
  });
});
