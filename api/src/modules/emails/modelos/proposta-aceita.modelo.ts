import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface PropostaAceitaDados {
  fornecedorNome?: string;
  organizadorNome: string;
  eventoNome: string;
  contratacaoId: string;
  preReservaHoras?: number;
  siteUrl?: string;
}

export function modeloPropostaAceita(dados: PropostaAceitaDados): EmailRenderizado {
  const fornecedorEscapado = escaparHtml(dados.fornecedorNome || 'Fornecedor');
  const organizadorEscapado = escaparHtml(dados.organizadorNome || 'Organizador');
  const eventoEscapado = escaparHtml(dados.eventoNome || 'evento');
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = `/fornecedor/contratacoes/${dados.contratacaoId}`;
  const horas = dados.preReservaHoras ?? 48;

  const assunto = `Sua proposta foi aceita! Pré-reserva confirmada: ${dados.eventoNome || 'evento'}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Boas notícias, ${fornecedorEscapado}! Sua proposta foi aceita.
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      O organizador <strong>${organizadorEscapado}</strong> aceitou sua proposta para o evento <strong>"${eventoEscapado}"</strong>!
    </p>

    <div style="background-color: #fff1db; border-left: 4px solid #8a4b00; padding: 14px 16px; border-radius: 6px; margin: 20px 0; font-size: 14px; color: #8a4b00; line-height: 1.5;">
      <strong>Pré-reserva de ${horas}h ativa:</strong> A data foi pré-reservada em sua agenda. O organizador tem até ${horas} horas para realizar o pagamento do sinal e garantir a contratação definitiva.
    </div>

    <p style="margin: 0 0 8px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Acompanhe os próximos passos da contratação diretamente no seu painel.
    </p>
  `;

  const conteudoTexto = `Boas notícias, ${dados.fornecedorNome || 'Fornecedor'}! Sua proposta foi aceita.

O organizador ${dados.organizadorNome} aceitou sua proposta para o evento "${dados.eventoNome}".

Pré-reserva de ${horas}h ativa: A data foi pré-reservada em sua agenda. O organizador tem até ${horas} horas para efetuar o pagamento do sinal.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Ver contratação',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail conforme suas preferências de notificação do Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
