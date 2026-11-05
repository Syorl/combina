import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface MensagemResumoItem {
  autorNome: string;
  texto: string;
  criadoEm?: Date | string;
}

export interface NovaMensagemDados {
  destinatarioNome?: string;
  remetenteNome: string;
  eventoNome: string;
  solicitacaoId: string;
  papelDestinatario: 'ORGANIZADOR' | 'FORNECEDOR';
  mensagens: MensagemResumoItem[];
  totalMensagens?: number;
  siteUrl?: string;
}

export function modeloNovaMensagem(dados: NovaMensagemDados): EmailRenderizado {
  const destinatarioEscapado = escaparHtml(dados.destinatarioNome || 'Olá');
  const remetenteEscapado = escaparHtml(dados.remetenteNome);
  const eventoEscapado = escaparHtml(dados.eventoNome);
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const total = dados.totalMensagens ?? dados.mensagens.length;
  const link = dados.papelDestinatario === 'FORNECEDOR'
    ? `/fornecedor/solicitacoes/${dados.solicitacaoId}`
    : `/organizador/solicitacoes/${dados.solicitacaoId}`;

  const assunto = total > 1
    ? `Resumo de ${total} novas mensagens de ${dados.remetenteNome} — ${dados.eventoNome}`
    : `Nova mensagem de ${dados.remetenteNome} — ${dados.eventoNome}`;

  const itensHtml = dados.mensagens.map((msg) => {
    const autor = escaparHtml(msg.autorNome);
    const texto = escaparHtml(msg.texto);
    return `
      <div style="background-color: #f9fafb; border-left: 3px solid #d9381e; padding: 12px 14px; border-radius: 4px; margin-bottom: 10px;">
        <div style="font-size: 13px; font-weight: 700; color: #16181d; margin-bottom: 4px;">${autor}:</div>
        <div style="font-size: 14px; color: #3f4450; line-height: 1.5; white-space: pre-wrap;">${texto}</div>
      </div>
    `;
  }).join('');

  const itensTexto = dados.mensagens.map((msg) => `${msg.autorNome}: "${msg.texto}"`).join('\n\n');

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      ${total > 1 ? `Você tem ${total} novas mensagens` : 'Você recebeu uma nova mensagem'}
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Olá, ${destinatarioEscapado}. <strong>${remetenteEscapado}</strong> enviou mensagens na conversa do evento <strong>"${eventoEscapado}"</strong>:
    </p>

    <!-- Lista de mensagens agrupadas -->
    <div style="margin: 20px 0;">
      ${itensHtml}
    </div>

    <p style="margin: 0 0 8px 0; color: #5b6170; font-size: 13px; line-height: 1.5;">
      Para responder e continuar a conversa em tempo real, clique no botão abaixo.
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.destinatarioNome || 'Olá'}.

${remetenteEscapado} enviou ${total > 1 ? `${total} novas mensagens` : 'uma nova mensagem'} na conversa do evento "${dados.eventoNome}":

${itensTexto}

Responda diretamente na plataforma Combina.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Responder mensagem',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail de resumo porque há novas mensagens não lidas no chat do Combina. Você pode silenciar conversas individuais a qualquer momento.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
