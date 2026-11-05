export const DADOS_EXEMPLO_MODELOS: Record<string, any> = {
  'boas-vindas': {
    nome: 'Mariana Silva',
  },
  'confirmar-email': {
    nome: 'Mariana Silva',
    token: 'exemplo-token-confirmacao-abc123xyz',
    linkConfirmacao: '/auth/confirmar-email?token=exemplo-token-confirmacao-abc123xyz',
  },
  'redefinir-senha': {
    nome: 'Carlos Eduardo',
    token: 'exemplo-token-redefinicao-456def789',
    linkRedefinicao: '/auth/redefinir-senha?token=exemplo-token-redefinicao-456def789',
  },
  'troca-email': {
    nome: 'Mariana Silva',
    token: 'exemplo-token-troca-789ghi012',
    novoEmail: 'mariana.novo@exemplo.com',
    linkConfirmacao: '/conta/confirmar-email?token=exemplo-token-troca-789ghi012',
    ehAvisoAntigo: false,
  },
  'nova-proposta': {
    organizadorNome: 'Mariana Silva',
    fornecedorNome: 'Buffet Delícias & Sabores',
    eventoNome: 'Casamento Mariana & Lucas',
    solicitacaoId: 'b78a9c1e-3f4a-4b62-9e81-123456789abc',
    valor: 4800.0,
  },
  'proposta-aceita': {
    fornecedorNome: 'Buffet Delícias & Sabores',
    organizadorNome: 'Mariana Silva',
    eventoNome: 'Casamento Mariana & Lucas',
    contratacaoId: 'c12d3e4f-5a6b-7c8d-9e0f-112233445566',
    preReservaHoras: 48,
  },
  'sinal-confirmado': {
    destinatarioNome: 'Mariana Silva',
    fornecedorNome: 'Buffet Delícias & Sabores',
    eventoNome: 'Casamento Mariana & Lucas',
    contratacaoId: 'c12d3e4f-5a6b-7c8d-9e0f-112233445566',
    valor: 1920.0,
    recibo: 'REC-2026-8849',
    ehFornecedor: false,
  },
  'lembrete-saldo': {
    organizadorNome: 'Mariana Silva',
    fornecedorNome: 'Buffet Delícias & Sabores',
    eventoNome: 'Casamento Mariana & Lucas',
    contratacaoId: 'c12d3e4f-5a6b-7c8d-9e0f-112233445566',
    valorSaldo: 2880.0,
    diasRestantes: 3,
  },
  'lembrete-evento': {
    organizadorNome: 'Mariana Silva',
    eventoNome: 'Casamento Mariana & Lucas',
    eventoId: 'e45f6a7b-8c9d-0e1f-2a3b-4c5d6e7f8a9b',
    diasRestantes: 7,
  },
  'avaliar-evento': {
    destinatarioNome: 'Mariana Silva',
    contraparteNome: 'Buffet Delícias & Sabores',
    eventoNome: 'Casamento Mariana & Lucas',
    contratacaoId: 'c12d3e4f-5a6b-7c8d-9e0f-112233445566',
    papel: 'ORGANIZADOR',
  },
  'nova-mensagem': {
    destinatarioNome: 'Mariana Silva',
    remetenteNome: 'Buffet Delícias & Sabores',
    eventoNome: 'Casamento Mariana & Lucas',
    solicitacaoId: 'b78a9c1e-3f4a-4b62-9e81-123456789abc',
    papelDestinatario: 'ORGANIZADOR',
    totalMensagens: 3,
    mensagens: [
      {
        autorNome: 'Buffet Delícias & Sabores',
        texto: 'Olá Mariana, atualizamos a lista de pratos veganos conforme combinamos!',
      },
      {
        autorNome: 'Buffet Delícias & Sabores',
        texto: 'Também adicionamos duas opções de sobremesa sem glúten.',
      },
      {
        autorNome: 'Buffet Delícias & Sabores',
        texto: 'Pode confirmar se o número final de convidados permanece em 120?',
      },
    ],
  },
  'comunicado-admin': {
    destinatarioNome: 'Mariana Silva',
    titulo: 'Novidades na proteção de pagamentos e reembolsos do Combina',
    mensagem: 'Implementamos novos recursos de segurança na custódia de valores e relatórios detalhados para garantir total tranquilidade na contratação dos fornecedores do seu evento.',
    link: '/painel',
  },
};
