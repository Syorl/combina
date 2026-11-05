import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface LembreteSaldoDados {
  organizadorNome?: string;
  fornecedorNome: string;
  eventoNome: string;
  contratacaoId: string;
  valorSaldo: number | string;
  diasRestantes?: number;
  dataVencimento?: string;
  siteUrl?: string;
}

export function modeloLembreteSaldo(dados: LembreteSaldoDados): EmailRenderizado {
  const organizadorEscapado = escaparHtml(dados.organizadorNome || 'Organizador');
  const fornecedorEscapado = escaparHtml(dados.fornecedorNome);
  const eventoEscapado = escaparHtml(dados.eventoNome);
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = `/organizador/contratacoes/${dados.contratacaoId}`;
  const dias = dados.diasRestantes ?? 3;

  const valorFormatado = typeof dados.valorSaldo === 'number'
    ? `R$ ${dados.valorSaldo.toFixed(2).replace('.', ',')}`
    : `R$ ${dados.valorSaldo}`;

  const assunto = `Lembrete: saldo da contratação a vencer em ${dias} dias — ${dados.eventoNome}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Lembrete de pagamento do saldo restante
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Olá, ${organizadorEscapado}. O saldo final referente à contratação de <strong>${fornecedorEscapado}</strong> para o evento <strong>"${eventoEscapado}"</strong> vence em <strong>${dias} dias</strong>.
    </p>

    <table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="background-color: #f9fafb; border: 1px solid #e3e5ea; border-radius: 8px; margin: 20px 0; padding: 16px;">
      <tr>
        <td style="font-size: 14px; color: #5b6170; padding-bottom: 6px;">Fornecedor:</td>
        <td align="right" style="font-size: 14px; font-weight: 700; color: #16181d; padding-bottom: 6px;">${fornecedorEscapado}</td>
      </tr>
      <tr>
        <td style="font-size: 14px; color: #5b6170; padding-bottom: 6px;">Evento:</td>
        <td align="right" style="font-size: 14px; font-weight: 700; color: #16181d; padding-bottom: 6px;">${eventoEscapado}</td>
      </tr>
      <tr>
        <td style="font-size: 14px; color: #5b6170;">Saldo restante:</td>
        <td align="right" style="font-size: 16px; font-weight: 800; color: #d9381e;">${valorFormatado}</td>
      </tr>
    </table>

    <p style="margin: 0 0 8px 0; color: #3f4450; font-size: 14px; line-height: 1.6;">
      Efetue o pagamento em dia para manter o cronograma e os serviços 100% confirmados para a data do seu evento.
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.organizadorNome || 'Organizador'}.

Lembrete de vencimento do saldo da contratação:
Evento: ${dados.eventoNome}
Fornecedor: ${dados.fornecedorNome}
Saldo Restante: ${valorFormatado}
Vencimento em: ${dias} dias.

Efetue o pagamento pelo Combina para garantir a prestação do serviço sem imprevistos.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Efetuar pagamento do saldo',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail conforme as preferências de notificação financeira da sua conta Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
