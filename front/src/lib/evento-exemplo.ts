/** Dados fictícios de demonstração para a navegação sem atrito (Ideia U4). */

export interface EventoExemplo {
  id: string;
  nome: string;
  tipoEvento: string;
  descricao: string;
  data: string;
  horarioInicio: string;
  horarioFim: string;
  cidade: string;
  uf: string;
  bairro: string;
  endereco: string;
  convidadosEstimados: number;
  orcamentoTotal: number;
  tarefas: Array<{ id: string; titulo: string; concluida: boolean; categoria: string }>;
  pedidos: Array<{
    id: string;
    fornecedorNome: string;
    categoria: string;
    status: string;
    valor: string;
    sinal: string;
    detalhes: string;
  }>;
}

export const CHAVE_EVENTO_EXEMPLO = 'combina:evento-exemplo-ativo';

export function gerarEventoExemplo(): EventoExemplo {
  const d = new Date();
  d.setDate(d.getDate() + 45);
  const dataIso = d.toISOString();

  return {
    id: 'exemplo',
    nome: 'Aniversário de 30 Anos — Marina Silva',
    tipoEvento: 'Aniversário',
    descricao: 'Celebração com amigos e familiares em clima acolhedor e animado.',
    data: dataIso,
    horarioInicio: '19:00',
    horarioFim: '02:00',
    cidade: 'São Paulo',
    uf: 'SP',
    bairro: 'Pinheiros',
    endereco: 'Rua dos Pinheiros, 1200',
    convidadosEstimados: 120,
    orcamentoTotal: 35000,
    tarefas: [
      { id: 't1', titulo: 'Definir lista preliminar de convidados', concluida: true, categoria: 'Planejamento' },
      { id: 't2', titulo: 'Degustação e escolha do cardápio do buffet', concluida: true, categoria: 'Buffet' },
      { id: 't3', titulo: 'Escolher paleta de cores e estilo da decoração', concluida: false, categoria: 'Decoração' },
      { id: 't4', titulo: 'Contratar fotógrafo e equipe de filmagem', concluida: false, categoria: 'Fotografia' },
      { id: 't5', titulo: 'Enviar convites virtuais e confirmar presenças', concluida: false, categoria: 'Convites' },
      { id: 't6', titulo: 'Alinhar repertório e playlist com DJ', concluida: false, categoria: 'Música' },
    ],
    pedidos: [
      {
        id: 'p1',
        fornecedorNome: 'Buffet Harmonia Gourmet',
        categoria: 'Buffet',
        status: 'Proposta recebida',
        valor: 'R$ 14.500,00',
        sinal: 'R$ 5.800,00 (40%)',
        detalhes: 'Cardápio finger food + jantar completo para 120 pessoas, garçons e louças inclusas.',
      },
      {
        id: 'p2',
        fornecedorNome: 'Lente Criativa Fotografia',
        categoria: 'Fotografia',
        status: 'Proposta recebida',
        valor: 'R$ 4.200,00',
        sinal: 'R$ 1.680,00 (40%)',
        detalhes: 'Cobertura de 6 horas com 2 fotógrafos, todas as fotos tratadas em alta resolução e prévia em 48h.',
      },
      {
        id: 'p3',
        fornecedorNome: 'DJ Marcos & Som Festas',
        categoria: 'Música',
        status: 'Aguardando proposta',
        valor: 'R$ 3.000,00 (estimado)',
        sinal: 'A definir',
        detalhes: 'Som profissional, microfones sem fio e jogo de iluminação para pista.',
      },
    ],
  };
}

export function ativarEventoExemplo(): void {
  try {
    localStorage.setItem(CHAVE_EVENTO_EXEMPLO, '1');
    localStorage.setItem('combina:tour-v1', '1');
  } catch {
    /* sem localStorage */
  }
}

export function desativarEventoExemplo(): void {
  try {
    localStorage.removeItem(CHAVE_EVENTO_EXEMPLO);
  } catch {
    /* sem localStorage */
  }
}

export function ehEventoExemploAtivo(): boolean {
  try {
    return localStorage.getItem(CHAVE_EVENTO_EXEMPLO) === '1';
  } catch {
    return false;
  }
}
