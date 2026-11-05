import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface AvaliarEventoDados {
  destinatarioNome?: string;
  contraparteNome: string;
  eventoNome: string;
  contratacaoId: string;
  papel: 'ORGANIZADOR' | 'FORNECEDOR';
  siteUrl?: string;
}

export function modeloAvaliarEvento(dados: AvaliarEventoDados): EmailRenderizado {
  const destinatarioEscapado = escaparHtml(dados.destinatarioNome || 'Olá');
  const contraparteEscapada = escaparHtml(dados.contraparteNome);
  const eventoEscapado = escaparHtml(dados.eventoNome);
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const ehOrganizador = dados.papel === 'ORGANIZADOR';
  const link = ehOrganizador
    ? `/organizador/contratacoes/${dados.contratacaoId}`
    : `/fornecedor/contratacoes/${dados.contratacaoId}`;

  const assunto = `Como foi sua experiência no evento "${dados.eventoNome}"? Avalie no Combina`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      O evento "${eventoEscapado}" aconteceu!
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Olá, ${destinatarioEscapado}. Esperamos que o evento tenha sido memorável e um grande sucesso!
    </p>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      ${ehOrganizador
        ? `Sua avaliação sobre o serviço prestado por <strong>${contraparteEscapada}</strong> é fundamental para fortalecer a nossa comunidade e reconhecer o trabalho de qualidade.`
        : `Conte-nos como foi a experiência de prestar serviço para <strong>${contraparteEscapada}</strong>. As avaliações mútuas tornam a rede de eventos cada vez mais confiável.`
      }
    </p>
    <p style="margin: 0 0 8px 0; color: #3f4450; font-size: 14px; line-height: 1.6;">
      Leva menos de 1 minuto para deixar sua nota e comentários!
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.destinatarioNome || 'Olá'}.

O evento "${dados.eventoNome}" foi realizado!

${ehOrganizador
  ? `Avalie o serviço prestado por ${dados.contraparteNome} no Combina.`
  : `Avalie o organizador ${dados.contraparteNome} no Combina.`
}

Sua opinião é fundamental para a comunidade e leva menos de 1 minuto!`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Avaliar agora',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail para avaliar uma contratação realizada no Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
