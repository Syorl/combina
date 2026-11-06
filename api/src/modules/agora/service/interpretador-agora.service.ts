import { Injectable } from '@nestjs/common';
import { CategoriaAgora, ModoPedidoAgora } from '../agora.constants';
import { InterpretarFraseDto } from '../dto/interpretar-frase.dto';

export interface RascunhoFraseAgora {
  textoOriginal: string;
  pessoas: number | null;
  categorias: CategoriaAgora[];
  horario: string | null;
  modo: ModoPedidoAgora | null;
}

const EXTENSO_NUMEROS: Record<string, number> = {
  um: 1,
  uma: 1,
  sozinho: 1,
  dois: 2,
  duas: 2,
  casal: 2,
  tres: 3,
  três: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
};

// Dezenas compostas (21..49)
const DEZENAS: Record<string, number> = {
  vinte: 20,
  trinta: 30,
  quarenta: 40,
};

const UNIDADES: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  três: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
};

@Injectable()
export class InterpretadorAgoraService {
  interpretar(dto: InterpretarFraseDto): RascunhoFraseAgora {
    const textoOriginal = dto.texto.trim();

    // 1. Horário extraído primeiro para mascará-lo na detecção de pessoas (evita confundir "em 1 hora" com "1 pessoa")
    const { horario, textoSemHorario } = this.extrairHorario(textoOriginal);

    // 2. Extrai quantidade de pessoas
    const pessoas = this.extrairPessoas(textoSemHorario);

    // 3. Extrai categorias por sinônimos
    const categorias = this.extrairCategorias(textoOriginal);

    // 4. Extrai modo do pedido
    const modo = this.extrairModo(textoOriginal);

    return {
      textoOriginal,
      pessoas,
      categorias,
      horario,
      modo,
    };
  }

  private extrairHorario(texto: string): { horario: string | null; textoSemHorario: string } {
    let horario: string | null = null;
    let textoRestante = texto;

    // A. "hoje à noite", "à noite", "hoje de noite", "à tarde", "no almoço"
    const regexPeriodo =
      /(?:^|[\s,])((?:hoje\s+)?(?:à|a|de)\s+(?:noite|tarde)|(?:hoje\s+)?no\s+almo[cç]o|hoje\s+a\s+noite)(?:$|[\s,.])/iu;
    const matchPeriodo = textoRestante.match(regexPeriodo);
    if (matchPeriodo && matchPeriodo[1] && matchPeriodo.index !== undefined) {
      const achado = matchPeriodo[1].trim();
      const norm = achado.toLowerCase();
      if (norm.includes('noite')) horario = 'hoje à noite';
      else if (norm.includes('tarde')) horario = 'à tarde';
      else if (norm.includes('almoço') || norm.includes('almoco')) horario = 'no almoço';
      else horario = achado;

      const idx = textoRestante.indexOf(achado);
      textoRestante =
        textoRestante.slice(0, idx) +
        ' '.repeat(achado.length) +
        textoRestante.slice(idx + achado.length);
      return { horario, textoSemHorario: textoRestante };
    }

    // B. "em 1 hora", "em 2 horas", "em 30 minutos", "em 45 min", "daqui a 1 hora", "daqui 2 horas"
    const regexRelativo =
      /\b(?:em|daqui\s+a?|dentro\s+de)\s*(\d+|uma|duas|meia)\s*(horas?|hrs?|h|minutos?|mins?|min)\b/i;
    const matchRelativo = textoRestante.match(regexRelativo);
    if (matchRelativo && matchRelativo.index !== undefined) {
      const achado = matchRelativo[0];
      horario = achado.trim();
      textoRestante =
        textoRestante.slice(0, matchRelativo.index) +
        ' '.repeat(achado.length) +
        textoRestante.slice(matchRelativo.index + achado.length);
      return { horario, textoSemHorario: textoRestante };
    }

    // C. "às 19h", "às 19:30", "as 20h", "19:30", "20:00", "às 19 horas"
    const regexHoraExata =
      /(?:^|[\s,])((?:às|as|para\s+às|para\s+as)?\s*[0-2]?\d(?::[0-5]\d|h[0-5]\d|h|\s*horas?))(?:$|[\s,.])/iu;
    const matchHoraExata = textoRestante.match(regexHoraExata);
    if (matchHoraExata && matchHoraExata[1]) {
      const achado = matchHoraExata[1].trim();
      if (!/^\d+\s*horas?$/i.test(achado) || /^(?:às|as)\b/i.test(achado)) {
        horario = achado;
        const idx = textoRestante.indexOf(achado);
        textoRestante =
          textoRestante.slice(0, idx) +
          ' '.repeat(achado.length) +
          textoRestante.slice(idx + achado.length);
        return { horario, textoSemHorario: textoRestante };
      }
    }

    // D. "agora", "já", "o quanto antes", "o mais rápido possível", "urgente"
    const regexImediato =
      /(?:^|[\s,])(agora|j[aá]|o quanto antes|o mais r[aá]pido poss[ií]vel|urgente)(?:$|[\s,.!])/iu;
    const matchImediato = textoRestante.match(regexImediato);
    if (matchImediato && matchImediato[1]) {
      horario = 'agora';
      const achado = matchImediato[1];
      const idx = textoRestante.indexOf(achado);
      textoRestante =
        textoRestante.slice(0, idx) +
        ' '.repeat(achado.length) +
        textoRestante.slice(idx + achado.length);
      return { horario, textoSemHorario: textoRestante };
    }

    return { horario: null, textoSemHorario: texto };
  }

  private extrairPessoas(texto: string): number | null {
    // 1. Expressões compostas por extenso (ex: "vinte e duas pessoas", "trinta e cinco")
    for (const [dezenaNome, dezenaValor] of Object.entries(DEZENAS)) {
      for (const [unidadeNome, unidadeValor] of Object.entries(UNIDADES)) {
        const regexComposta = new RegExp(
          `\\b(?:pra|para|p\\/|umas?|uns?|cerca\\s+de|mais\\s+ou\\s+menos)?\\s*${dezenaNome}\\s+e\\s+${unidadeNome}\\s*(?:pessoas?|amigos?|convidados?|lugares|cabecas?|cabeças?|gente)?\\b`,
          'i',
        );
        if (regexComposta.test(texto)) {
          const total = dezenaValor + unidadeValor;
          if (total >= 1 && total <= 50) return total;
        }
      }
    }

    // 2. Extenso simples (ex: "pra oito", "dez pessoas", "casal", "duas pessoas", "meia dúzia")
    if (/\b(?:meia\s+dúzia|meia\s+duzia)\b/i.test(texto)) {
      return 6;
    }
    if (/\b(?:uma\s+dúzia|uma\s+duzia)\b/i.test(texto)) {
      return 12;
    }

    for (const [palavra, valor] of Object.entries(EXTENSO_NUMEROS)) {
      const regexExtenso = new RegExp(
        `\\b(?:pra|para|p\\/|umas?|uns?|cerca\\s+de|mais\\s+ou\\s+menos|de|com|somos\\s+(?:em\\s+)?|grupo\\s+de|turma\\s+de|mesa\\s+pra)\\s+${palavra}\\s*(?:pessoas?|amigos?|convidados?|lugares|cabecas?|cabeças?|gente)?\\b|\\b${palavra}\\s+(?:pessoas?|amigos?|convidados?|lugares|cabecas?|cabeças?)\\b`,
        'i',
      );
      if (regexExtenso.test(texto)) {
        return valor;
      }
    }

    // 3. Dígitos numéricos diretos (ex: "pra 8", "10 pessoas", "umas 10 pessoas", "mesa pra 4", "grupo de 15")
    const regexDigitos =
      /\b(?:pra|para|p\/|umas?|uns?|cerca\s+de|mais\s+ou\s+menos|de|com|somos\s+(?:em\s+)?|grupo\s+de|turma\s+de|mesa\s+pra)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:pessoas?|amigos?|convidados?|lugares|cabecas?|cabeças?|gente)\b/i;
    const matchDigito = texto.match(regexDigitos);
    if (matchDigito) {
      const numStr = matchDigito[1] || matchDigito[2];
      const val = parseInt(numStr, 10);
      if (val >= 1 && val <= 50) {
        return val;
      }
    }

    // 4. Casos especiais: "sozinho" -> 1, "casal" -> 2
    if (/\b(?:sozinho|sozinha)\b/i.test(texto)) return 1;
    if (/\b(?:casal)\b/i.test(texto)) return 2;

    return null;
  }

  private extrairCategorias(texto: string): CategoriaAgora[] {
    const t = texto.toLowerCase();
    const categorias = new Set<CategoriaAgora>();

    // COMIDA
    if (
      /\b(pizza|pizzas|pizzaria|esfiha|esfihas|esfirra|esfirras|hamb[uú]rguer|hamb[uú]rgueres|burger|burgers|burguer|burguers|lanche|lanches|salgado|salgados|salgadinho|salgadinhos|petisco|petiscos|por[cç][aã]o|por[cç][oõ]es|pastel|past[eé]is|coxinha|coxinhas|carne|carnes|churrasco|picanha|espetinho|espetinhos|almo[cç]o|janta|jantar|rango|refei[cç][aã]o|comida|comidas|batata\s+frita|sushi|temaki)\b/i.test(
        t,
      )
    ) {
      categorias.add(CategoriaAgora.COMIDA);
    }

    // BEBIDA
    if (
      /\b(cerveja|cervejas|chopp|chope|breja|brejas|latas?|latinhas?|fardo|fardos|refri|refris|refrigerante|refrigerantes|coca|coca-cola|suco|sucos|energ[eé]tico|energ[eé]ticos|vinho|vinhos|destilado|destilados|vodka|gin|whisky|u[ií]sque|drinks?|drinques?|coquetel|coquet[eé]is|[aá]gua|bebida|bebidas)\b/i.test(
        t,
      )
    ) {
      categorias.add(CategoriaAgora.BEBIDA);
    }

    // GELO_CARVAO
    if (/\b(gelo|carv[aã]o|carvao|acendedor)\b/i.test(t)) {
      categorias.add(CategoriaAgora.GELO_CARVAO);
    }

    // SOM_LUZ
    if (
      /\b(som|caixa\s+de\s+som|caixas\s+de\s+som|jbl|caixa\s+amplificada|microfone|microfones|dj|ilumina[cç][aã]o|luz|luzes|canh[aã]o\s+de\s+luz|canhoes\s+de\s+luz|fita\s+led)\b/i.test(
        t,
      )
    ) {
      categorias.add(CategoriaAgora.SOM_LUZ);
    }

    // DOCES_BOLO
    if (
      /\b(bolo|bolos|torta|tortas|docinho|docinhos|brigadeiro|brigadeiros|beijinho|beijinhos|doce|doces|sobremesa|sobremesas|cupcakes?|brownies?)\b/i.test(
        t,
      )
    ) {
      categorias.add(CategoriaAgora.DOCES_BOLO);
    }

    // RESERVA_BAR
    if (/\b(bar|bares|boteco|pub|pubs|mesa|mesas|reserva|reservar|bistr[oô]|lounge)\b/i.test(t)) {
      categorias.add(CategoriaAgora.RESERVA_BAR);
    }

    // UTILIDADES
    if (
      /\b(descart[aá]ve(?:l|is)|copos?|pratos?|guardanapos?|talheres?)\b/i.test(t)
    ) {
      categorias.add(CategoriaAgora.UTILIDADES);
    }

    return Array.from(categorias);
  }

  private extrairModo(texto: string): ModoPedidoAgora | null {
    const t = texto.toLowerCase();

    // 1. RESERVA: "bar", "mesa", "reserva", "lounge", "bistrô"
    // Caso especial: se a pessoa falar "reserva", "mesa" ou "bar" (sem "entregar")
    if (
      /\b(reserva|reservar|mesa|mesas|no\s+bar|bar|bares|no\s+boteco|boteco|no\s+pub|pub|pubs|no\s+lounge|lounge|no\s+bistr[oô]|bistr[oô]|lugar|lugares|sentar)\b/i.test(
        t,
      )
    ) {
      // Se não houver menção explícita a entregar em casa
      if (!/\b(aqui\s+em\s+casa|em\s+casa|entregar|delivery)\b/i.test(t)) {
        return ModoPedidoAgora.RESERVA;
      }
    }

    // 2. RETIRADA: "buscar", "retirar", "passo aí", "pegar"
    if (
      /\b(buscar|retirar|retirada|passo\s+a[ií]|passar\s+a[ií]|vou\s+buscar|pego\s+a[ií]|pegar\s+l[aá]|pego\s+no\s+balc[aã]o|no\s+balc[aã]o)\b/i.test(
        t,
      )
    ) {
      return ModoPedidoAgora.RETIRADA;
    }

    // 3. ENTREGA: "aqui em casa", "entregar", "entrega", "delivery", "manda aqui", "trazer"
    if (
      /\b(aqui\s+em\s+casa|em\s+casa|entregar|entrega|delivery|manda\s+aqui|trazer|traz\s+aqui|mandar\s+aqui|meu\s+ap|no\s+condom[ií]nio)\b/i.test(
        t,
      )
    ) {
      return ModoPedidoAgora.ENTREGA;
    }

    // Se mencionou "bar" ou "mesa" mesmo com outros termos sem entrega:
    if (/\b(bar|bares|boteco|pub)\b/i.test(t)) {
      return ModoPedidoAgora.RESERVA;
    }

    return null;
  }
}
