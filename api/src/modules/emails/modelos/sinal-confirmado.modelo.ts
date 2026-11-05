import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface SinalConfirmadoDados {
  destinatarioNome?: string;
  fornecedorNome: string;
  eventoNome: string;
  contratacaoId: string;
  valor: number | string;
  recibo: string;
  ehFornecedor?: boolean;
  siteUrl?: string;
}

export function modeloSinalConfirmado(dados: SinalConfirmadoDados): EmailRenderizado {
  const nomeEscapado = escaparHtml(dados.destinatarioNome || 'Cliente');
  const fornecedorEscapado = escaparHtml(dados.fornecedorNome);
  const eventoEscapado = escaparHtml(dados.eventoNome);
  const reciboEscapado = escaparHtml(dados.recibo);
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = dados.ehFornecedor
    ? `/fornecedor/contratacoes/${dados.contratacaoId}`
    : `/organizador/contratacoes/${dados.contratacaoId}`;

  const valorFormatado = typeof dados.valor === 'number'
    ? `R$ ${dados.valor.toFixed(2).replace('.', ',')}`
    : `R$ ${dados.valor}`;

  const assunto = `Recibo de pagamento: sinal confirmado — ${dados.eventoNome}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      ${dados.ehFornecedor ? 'Contratação confirmada!' : 'Sinal confirmado! Data garantida.'}
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      ${dados.ehFornecedor
        ? `O sinal para o evento <strong>"${eventoEscapado}"</strong> foi pago. A data está 100% garantida na sua agenda e o endereço do evento foi liberado!`
        : `O pagamento do sinal para a contratação com <strong>${fornecedorEscapado}</strong> no evento <strong>"${eventoEscapado}"</strong> foi confirmado com sucesso!`
      }
    </p>

    <!-- Cartão de Recibo -->
    <table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="background-color: #f9fafb; border: 1px solid #e3e5ea; border-radius: 8px; margin: 24px 0; padding: 18px;">
      <tr>
        <td colspan="2" style="padding-bottom: 12px; border-bottom: 1px dashed #dadde3;">
          <span style="font-size: 11px; font-weight: 800; color: #17663f; background-color: #e6f4ec; padding: 3px 8px; border-radius: 4px; text-transform: uppercase;">Pagamento Aprovado</span>
          <span style="float: right; font-size: 12px; color: #5b6170;">Recibo: <strong>${reciboEscapado}</strong></span>
        </td>
      </tr>
      <tr>
        <td style="font-size: 14px; color: #5b6170; padding-top: 12px; padding-bottom: 6px;">Evento:</td>
        <td align="right" style="font-size: 14px; font-weight: 700; color: #16181d; padding-top: 12px; padding-bottom: 6px;">${eventoEscapado}</td>
      </tr>
      <tr>
        <td style="font-size: 14px; color: #5b6170; padding-bottom: 6px;">Fornecedor:</td>
        <td align="right" style="font-size: 14px; font-weight: 700; color: #16181d; padding-bottom: 6px;">${fornecedorEscapado}</td>
      </tr>
      <tr>
        <td style="font-size: 14px; color: #5b6170;">Valor do Sinal:</td>
        <td align="right" style="font-size: 17px; font-weight: 800; color: #17663f;">${valorFormatado}</td>
      </tr>
    </table>

    <p style="margin: 0 0 8px 0; color: #3f4450; font-size: 14px; line-height: 1.6;">
      O valor pago fica guardado em custódia segura até a data do evento, garantindo a tranquilidade de ambas as partes.
    </p>
  `;

  const conteudoTexto = `Recibo de Pagamento — Sinal Confirmado

Evento: ${dados.eventoNome}
Fornecedor: ${dados.fornecedorNome}
Recibo nº: ${dados.recibo}
Valor do Sinal: ${valorFormatado}
Status: Pagamento Aprovado em Custódia Segura

A data está 100% garantida na agenda!`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Ver detalhes da contratação',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail como comprovante de transação efetuada na plataforma Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
