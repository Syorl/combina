import { RespostaConvidado } from '../../src/generated/prisma/client';
import { calcularContadores, ConvidadosService } from '../../src/modules/convidados/service/convidados.service';
import { contatoValido, interpretarImportacao, limparTexto } from '../../src/modules/convidados/util/importacao';

describe('Importação de convidados', () => {
  it('aceita um nome por linha, ignora linhas vazias e cabeçalho', () => {
    const r = interpretarImportacao('nome,contato\nAna\n\n  Bruno  \r\nCarla');
    expect('excedeu' in r).toBe(false);
    if ('excedeu' in r) return;
    expect(r.validos.map((v) => v.nome)).toEqual(['Ana', 'Bruno', 'Carla']);
    expect(r.erros).toEqual([]);
  });

  it('lê CSV com ; ou , e aspas', () => {
    const r = interpretarImportacao('"Silva, Ana";ana@x.com;Família;2;"sem lactose; sem glúten"\nBruno,11 98888-7777,amigos,0,');
    if ('excedeu' in r) throw new Error('não deveria exceder');
    expect(r.validos[0]).toEqual({
      nome: 'Silva, Ana',
      contato: 'ana@x.com',
      grupo: 'família',
      acompanhantesPermitidos: 2,
      restricaoAlimentar: 'sem lactose; sem glúten',
    });
    expect(r.validos[1]).toMatchObject({ nome: 'Bruno', contato: '11 98888-7777', acompanhantesPermitidos: 0 });
  });

  it('aponta a linha dos erros e segue com as demais', () => {
    const r = interpretarImportacao('Ana;não-é-contato\n;x@y.com\nCarla;;;99\nDiego');
    if ('excedeu' in r) throw new Error('não deveria exceder');
    expect(r.validos.map((v) => v.nome)).toEqual(['Diego']);
    expect(r.erros.map((e) => e.linha)).toEqual([1, 2, 3]);
  });

  it('recusa mais de 1000 linhas', () => {
    const texto = Array.from({ length: 1001 }, (_, i) => `C${i}`).join('\n');
    expect(interpretarImportacao(texto)).toEqual({ excedeu: true });
    const ok = interpretarImportacao(Array.from({ length: 1000 }, (_, i) => `C${i}`).join('\n'));
    expect('excedeu' in ok).toBe(false);
  });

  it('trata tudo como texto: remove caracteres de controle e invisíveis', () => {
    expect(limparTexto(`  Ana${String.fromCharCode(0)}${String.fromCharCode(0x200b)}  Paula${String.fromCharCode(0x202e)} `)).toBe('Ana Paula');
    expect(limparTexto('=HYPERLINK("x")')).toBe('=HYPERLINK("x")');
  });

  it('valida contato como e-mail ou telefone', () => {
    expect(contatoValido('ana@exemplo.com')).toBe(true);
    expect(contatoValido('+55 (11) 98888-7777')).toBe(true);
    expect(contatoValido('1234')).toBe(false);
    expect(contatoValido('rua x')).toBe(false);
  });
});

describe('Contadores e texto para o buffet', () => {
  it('conta respostas, pessoas confirmadas e chegadas', () => {
    const c = calcularContadores([
      { resposta: RespostaConvidado.CONFIRMADO, acompanhantes: 2, checkinEm: new Date() },
      { resposta: RespostaConvidado.CONFIRMADO, acompanhantes: 0, checkinEm: null },
      { resposta: RespostaConvidado.PENDENTE, acompanhantes: 0, checkinEm: null },
      { resposta: RespostaConvidado.TALVEZ, acompanhantes: 1, checkinEm: null },
      { resposta: RespostaConvidado.RECUSADO, acompanhantes: 0, checkinEm: null },
    ]);
    expect(c).toEqual({ convidados: 5, confirmados: 2, pendentes: 1, talvez: 1, recusados: 1, pessoasConfirmadas: 4, chegaram: 1 });
  });

  it('monta o texto das restrições dentro do limite do chat', () => {
    const service = new ConvidadosService({} as never, {} as never, {} as never, {} as never);
    const lista = Array.from({ length: 200 }, (_, i) => ({
      nome: `Convidado ${i}`,
      resposta: RespostaConvidado.CONFIRMADO,
      restricaoAlimentar: 'Sem glúten e sem lactose',
      acompanhantes: 1,
    }));
    const texto = service.montarTextoRestricoes('Festa', 400, lista);
    expect(texto.length).toBeLessThanOrEqual(2000);
    expect(texto).toContain('Convidado 0 (+1): Sem glúten e sem lactose');
    expect(texto).toMatch(/e mais \d+ convidado/);
  });
});
