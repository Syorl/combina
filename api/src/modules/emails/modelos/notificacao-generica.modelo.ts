import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface NotificacaoGenericaDados {
  destinatarioNome?: string;
  titulo: string;
  mensagem: string;
  link?: string | null;
  siteUrl?: string;
}

export function modeloNotificacaoGenerica(dados: NotificacaoGenericaDados): EmailRenderizado {
  const destinatarioEscapado = escaparHtml(dados.destinatarioNome || 'Olá');
  const tituloEscapado = escaparHtml(dados.titulo);
  const mensagemEscapada = escaparHtml(dados.mensagem);
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = dados.link || '/';

  const assunto = dados.titulo;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      ${tituloEscapado}
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Olá, ${destinatarioEscapado}.
    </p>
    <div style="margin: 0 0 20px 0; color: #3f4450; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">
      ${mensagemEscapada}
    </div>
  `;

  const conteudoTexto = `Olá, ${dados.destinatarioNome || 'Olá'}.

${dados.titulo}

${dados.mensagem}
`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Ver detalhes no Combina',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail conforme suas preferências de notificação da plataforma Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
