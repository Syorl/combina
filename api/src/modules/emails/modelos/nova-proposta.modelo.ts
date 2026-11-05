import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface NovaPropostaDados {
  organizadorNome?: string;
  fornecedorNome: string;
  eventoNome: string;
  solicitacaoId: string;
  valor?: number | string;
  siteUrl?: string;
}

export function modeloNovaProposta(dados: NovaPropostaDados): EmailRenderizado {
  const organizadorEscapado = escaparHtml(dados.organizadorNome || 'Organizador');
  const fornecedorEscapado = escaparHtml(dados.fornecedorNome || 'Fornecedor');
  const eventoEscapado = escaparHtml(dados.eventoNome || 'seu evento');
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = `/organizador/solicitacoes/${dados.solicitacaoId}`;

  const valorFormatado = dados.valor !== undefined
    ? (typeof dados.valor === 'number' ? `R$ ${dados.valor.toFixed(2).replace('.', ',')}` : `R$ ${dados.valor}`)
    : null;

  const assunto = `Nova proposta recebida: ${dados.eventoNome || 'seu evento'}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Olá, ${organizadorEscapado}! Você recebeu uma nova proposta.
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      O fornecedor <strong>${fornecedorEscapado}</strong> enviou uma proposta para o evento <strong>"${eventoEscapado}"</strong>.
    </p>

    <table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="background-color: #f9fafb; border: 1px solid #e3e5ea; border-radius: 8px; margin: 20px 0; padding: 16px;">
      <tr>
        <td style="font-size: 14px; color: #5b6170; padding-bottom: 6px;">Fornecedor:</td>
        <td align="right" style="font-size: 14px; font-weight: 700; color: #16181d; padding-bottom: 6px;">${fornecedorEscapado}</td>
      </tr>
      <tr>
        <td style="font-size: 14px; color: #5b6170; padding-bottom: ${valorFormatado ? '6px' : '0'};">Evento:</td>
        <td align="right" style="font-size: 14px; font-weight: 700; color: #16181d; padding-bottom: ${valorFormatado ? '6px' : '0'};">${eventoEscapado}</td>
      </tr>
      ${valorFormatado ? `
      <tr>
        <td style="font-size: 14px; color: #5b6170;">Valor da proposta:</td>
        <td align="right" style="font-size: 16px; font-weight: 800; color: #d9381e;">${valorFormatado}</td>
      </tr>
      ` : ''}
    </table>

    <p style="margin: 0 0 8px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Acesse o Combina para analisar os detalhes da proposta, negociar ou confirmar a reserva.
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.organizadorNome || 'Organizador'}! Você recebeu uma nova proposta.

O fornecedor ${dados.fornecedorNome} enviou uma proposta para o evento "${dados.eventoNome}".
${valorFormatado ? `Valor: ${valorFormatado}\n` : ''}
Acesse o Combina para conferir os detalhes e responder.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Ver detalhes da proposta',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail conforme suas preferências de notificação de novas propostas no Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
