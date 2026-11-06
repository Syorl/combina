import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface ConviteEventoDados {
  convidadoNome: string;
  eventoNome: string;
  /** Data já formatada (ex.: "sábado, 20 de dezembro de 2026"). */
  dataEvento?: string;
  horario?: string;
  bairro?: string;
  mensagem?: string;
  /** Caminho relativo do convite com o token do convidado (`/convite/<codigo>?t=<token>`). */
  linkConvite: string;
  jaRespondeu?: boolean;
  siteUrl?: string;
}

/** Convite/lembrete enviado ao convidado com e-mail (f9-01). Sem endereço: ele só aparece depois de confirmar. */
export function modeloConviteEvento(dados: ConviteEventoDados): EmailRenderizado {
  const nome = escaparHtml(dados.convidadoNome);
  const evento = escaparHtml(dados.eventoNome);
  const quando = [dados.dataEvento, dados.horario].filter(Boolean).join(' · ');
  const assunto = dados.jaRespondeu
    ? `Lembrete: ${dados.eventoNome}`
    : `Você foi convidado: ${dados.eventoNome}`;

  const linhas: Array<[string, string]> = [];
  if (quando) linhas.push(['Quando', quando]);
  if (dados.bairro) linhas.push(['Onde', dados.bairro]);

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      ${dados.jaRespondeu ? 'Falta pouco para o evento!' : 'Você recebeu um convite'}
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Olá, ${nome}. Você está na lista de convidados de <strong>"${evento}"</strong>.
    </p>
    ${linhas
      .map(
        ([r, v]) =>
          `<p style="margin: 0 0 6px 0; color: #3f4450; font-size: 15px; line-height: 1.6;"><strong>${r}:</strong> ${escaparHtml(v)}</p>`,
      )
      .join('')}
    ${
      dados.mensagem
        ? `<div style="background-color: #fcebe7; border-left: 4px solid #d9381e; padding: 14px 16px; border-radius: 6px; margin: 20px 0; font-size: 14px; color: #a82a14; line-height: 1.5;">${escaparHtml(dados.mensagem)}</div>`
        : ''
    }
    <p style="margin: 16px 0 0 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Abra o convite para responder se vai, quantas pessoas leva e se tem alguma restrição alimentar.
      O endereço completo aparece depois que você confirmar.
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.convidadoNome}.

Você está na lista de convidados de "${dados.eventoNome}".
${quando ? `Quando: ${quando}\n` : ''}${dados.bairro ? `Onde: ${dados.bairro}\n` : ''}${dados.mensagem ? `\n${dados.mensagem}\n` : ''}
Abra o convite para responder: o endereço completo aparece depois que você confirmar.`;

  const layout = renderizarLayoutBase({
    siteUrl: dados.siteUrl || 'http://localhost:3000',
    conteudoHtml,
    conteudoTexto,
    textoBotao: dados.jaRespondeu ? 'Ver meu convite' : 'Responder ao convite',
    linkBotao: dados.linkConvite,
    motivoRodape: 'Você recebeu este e-mail porque o organizador do evento incluiu seu endereço na lista de convidados.',
  });
  return { assunto, html: layout.html, texto: layout.texto };
}
