/**
 * Privacidade dos dados de um pedido do Combina Agora, conforme quem está olhando.
 * O fornecedor só recebe contato e endereço do cliente depois de ACEITAR o pedido (e enquanto ele anda); antes disso vê
 * só o nome. E-mail nunca sai; o id de usuário (conta) do fornecedor também não vai para o cliente.
 */
const STATUS_COM_CONTATO = new Set(['ACEITO', 'PREPARANDO', 'A_CAMINHO', 'PRONTO']);

export type PapelNoPedido = 'CLIENTE' | 'FORNECEDOR';

interface PedidoFormatado {
  status: string;
  endereco?: string | null;
  cliente?: { id: string; nome: string; email?: string | null; telefone?: string | null } | null;
  perfilFornecedor?: ({ usuarioId?: string } & Record<string, unknown>) | null;
  historico?: Array<{ autorId?: string | null } & Record<string, unknown>> | null;
  [chave: string]: unknown;
}

export function protegerPedido<T extends PedidoFormatado>(bruto: T, papel: PapelNoPedido): T {
  // O histórico guarda quem fez cada passo; a tela só precisa do papel (`autorDescricao`), nunca do id de conta da outra parte.
  const pedido = { ...bruto, historico: bruto.historico?.map(({ autorId: _autor, ...resto }) => resto) ?? bruto.historico } as T;
  if (papel === 'FORNECEDOR') {
    const liberado = STATUS_COM_CONTATO.has(pedido.status);
    const cliente = pedido.cliente
      ? { id: pedido.cliente.id, nome: pedido.cliente.nome, ...(liberado && pedido.cliente.telefone ? { telefone: pedido.cliente.telefone } : {}) }
      : pedido.cliente;
    return { ...pedido, cliente, endereco: liberado ? pedido.endereco : null };
  }
  const { usuarioId: _usuarioId, ...perfilSemConta } = pedido.perfilFornecedor ?? {};
  void _usuarioId;
  return {
    ...pedido,
    cliente: pedido.cliente ? { id: pedido.cliente.id, nome: pedido.cliente.nome } : pedido.cliente,
    perfilFornecedor: pedido.perfilFornecedor ? perfilSemConta : pedido.perfilFornecedor,
  };
}
