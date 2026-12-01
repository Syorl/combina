/**
 * Importação da lista de convidados (f9-01): texto colado (um nome por linha) ou CSV simples
 * `nome;contato;grupo;acompanhantes;restricao` (vírgula ou ponto e vírgula). Tudo é tratado como texto puro.
 */

export const MAXIMO_LINHAS_IMPORTACAO = 1000;
export const MAXIMO_ACOMPANHANTES = 20;

export interface LinhaConvidado {
  nome: string;
  contato?: string;
  grupo?: string;
  acompanhantesPermitidos: number;
  restricaoAlimentar?: string;
}

export interface ResultadoImportacao {
  validos: LinhaConvidado[];
  erros: Array<{ linha: number; motivo: string }>;
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

/** Remove caracteres de controle e espaços repetidos; não interpreta nada (sem fórmulas, sem HTML). */
export function limparTexto(valor: string | undefined | null): string {
  return String(valor ?? '')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Contato aceito: e-mail ou telefone (8 a 15 dígitos, com + ( ) - e espaços opcionais). */
export function contatoValido(contato: string): boolean {
  if (contato.includes('@')) return EMAIL.test(contato) && contato.length <= 254;
  if (!/^[+\d\s().-]+$/.test(contato)) return false;
  const digitos = contato.replace(/\D/g, '').length;
  return digitos >= 8 && digitos <= 15;
}

export function ehEmail(contato: string | null | undefined): boolean {
  return Boolean(contato && contato.includes('@') && EMAIL.test(contato));
}

/** Divide uma linha CSV respeitando aspas duplas ("a; b" vira um campo só). */
function dividirCsv(linha: string, separador: string): string[] {
  const campos: string[] = [];
  let atual = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else aspas = !aspas;
    } else if (c === separador && !aspas) {
      campos.push(atual);
      atual = '';
    } else atual += c;
  }
  campos.push(atual);
  return campos;
}

/** Lê o texto colado. Linhas vazias são ignoradas; acima de 1000 linhas com conteúdo, recusa tudo. */
export function interpretarImportacao(texto: string): ResultadoImportacao | { excedeu: true } {
  const linhas = texto.split(/\r\n|\n|\r/);
  const validos: LinhaConvidado[] = [];
  const erros: ResultadoImportacao['erros'] = [];
  let primeira = true;
  let qtd = 0;

  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const n = i + 1;
    if (l.trim() === '') continue;
    const separador = l.includes(';') ? ';' : l.includes(',') ? ',' : null;
    const campos = separador ? dividirCsv(l, separador) : [l];
    // Cabeçalho opcional na primeira linha ("nome;contato;...").
    if (primeira && separador && limparTexto(campos[0]).toLowerCase() === 'nome') {
      primeira = false;
      continue;
    }
    primeira = false;
    qtd++;
    if (qtd > MAXIMO_LINHAS_IMPORTACAO) return { excedeu: true };

    const [nomeBruto, contatoBruto, grupoBruto, acompBruto, restricaoBruta] = campos;
    const nome = limparTexto(nomeBruto);
    const contato = limparTexto(contatoBruto);
    const grupo = limparTexto(grupoBruto);
    const acompTexto = limparTexto(acompBruto);
    const restricao = limparTexto(restricaoBruta);

    if (nome.length === 0) {
      erros.push({ linha: n, motivo: 'Nome vazio' });
      continue;
    }
    if (nome.length > 120) {
      erros.push({ linha: n, motivo: 'Nome com mais de 120 caracteres' });
      continue;
    }
    if (contato && !contatoValido(contato)) {
      erros.push({ linha: n, motivo: 'Contato deve ser um e-mail ou telefone' });
      continue;
    }
    if (grupo.length > 40) {
      erros.push({ linha: n, motivo: 'Grupo com mais de 40 caracteres' });
      continue;
    }
    let acompanhantes = 0;
    if (acompTexto) {
      if (!/^\d{1,2}$/.test(acompTexto) || Number(acompTexto) > MAXIMO_ACOMPANHANTES) {
        erros.push({ linha: n, motivo: `Acompanhantes deve ser um número de 0 a ${MAXIMO_ACOMPANHANTES}` });
        continue;
      }
      acompanhantes = Number(acompTexto);
    }
    if (restricao.length > 200) {
      erros.push({ linha: n, motivo: 'Restrição alimentar com mais de 200 caracteres' });
      continue;
    }
    validos.push({
      nome,
      ...(contato && { contato }),
      ...(grupo && { grupo: grupo.toLowerCase() }),
      acompanhantesPermitidos: acompanhantes,
      ...(restricao && { restricaoAlimentar: restricao }),
    });
  }
  return { validos, erros };
}

/** `YYYY-MM-DD` de uma data no fuso de Brasília. */
export function diaEmBrasilia(data: Date): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(data);
}
