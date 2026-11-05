import { Prisma } from '../../../generated/prisma/client';

export function converterPeriodoParaDataInicio(periodoParam?: string | number): {
  dataInicio: Date;
  dias: number;
  rotulo: string;
  agrupamento: 'dia' | 'mes';
} {
  let dias = 30;
  let rotulo = '30d';
  let agrupamento: 'dia' | 'mes' = 'dia';

  if (typeof periodoParam === 'number') {
    dias = Math.max(1, periodoParam);
    rotulo = `${dias}d`;
    if (dias >= 360) {
      agrupamento = 'mes';
      rotulo = '12m';
    }
  } else if (typeof periodoParam === 'string') {
    const normalizado = periodoParam.trim().toLowerCase();
    if (normalizado === '7d') {
      dias = 7;
      rotulo = '7d';
      agrupamento = 'dia';
    } else if (normalizado === '30d') {
      dias = 30;
      rotulo = '30d';
      agrupamento = 'dia';
    } else if (normalizado === '90d') {
      dias = 90;
      rotulo = '90d';
      agrupamento = 'dia';
    } else if (normalizado === '12m' || normalizado === '365d') {
      dias = 365;
      rotulo = '12m';
      agrupamento = 'mes';
    } else if (normalizado === 'todos') {
      dias = 1825; // 5 anos
      rotulo = 'todos';
      agrupamento = 'mes';
    } else if (/^\d+$/.test(normalizado)) {
      dias = Math.max(1, Number(normalizado));
      rotulo = `${dias}d`;
      if (dias >= 360) {
        agrupamento = 'mes';
        rotulo = '12m';
      }
    }
  }

  const dataInicio = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  return { dataInicio, dias, rotulo, agrupamento };
}

export function adicionarDiasUteis(dataBase: Date, diasUteis: number): Date {
  const resultado = new Date(dataBase);
  let diasAdicionados = 0;

  while (diasAdicionados < diasUteis) {
    resultado.setDate(resultado.getDate() + 1);
    const diaDaSemana = resultado.getDay();
    // 0 = Domingo, 6 = Sábado
    if (diaDaSemana !== 0 && diaDaSemana !== 6) {
      diasAdicionados++;
    }
  }

  return resultado;
}

export function formatarDecimal(valor: Prisma.Decimal | number | null | undefined): string {
  if (valor === null || valor === undefined) return '0.00';
  const num = typeof valor === 'number' ? valor : Number(valor);
  return isNaN(num) ? '0.00' : num.toFixed(2);
}

export function formatarDecimalCsv(valor: Prisma.Decimal | number | null | undefined): string {
  if (valor === null || valor === undefined) return '0,00';
  const num = typeof valor === 'number' ? valor : Number(valor);
  if (isNaN(num)) return '0,00';
  return num.toFixed(2).replace('.', ',');
}

export function escaparCampoCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  let str = String(valor);
  // Injeção de fórmula: texto vindo de usuário (nome, descrição) que começa com = + - @ ou tab vira fórmula no
  // Excel/LibreOffice. Números (ex.: "-50,00") continuam como estão.
  if (/^[=+\-@\t\r]/.test(str) && !/^-?\d[\d.]*(,\d+)?$/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function gerarCsvComBom(cabecalhos: string[], linhas: Array<unknown[]>): string {
  const BOM = '\uFEFF';
  const cabecalhoLinha = cabecalhos.map(escaparCampoCsv).join(';');
  const dadosLinhas = linhas.map((linha) => linha.map(escaparCampoCsv).join(';'));
  return BOM + [cabecalhoLinha, ...dadosLinhas].join('\r\n');
}
