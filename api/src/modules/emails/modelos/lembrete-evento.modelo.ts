import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface LembreteEventoDados {
  organizadorNome?: string;
  eventoNome: string;
  eventoId: string;
  diasRestantes: number;
  dataEvento?: string;
  siteUrl?: string;
}

export function modeloLembreteEvento(dados: LembreteEventoDados): EmailRenderizado {
  const organizadorEscapado = escaparHtml(dados.organizadorNome || 'Organizador');
  const eventoEscapado = escaparHtml(dados.eventoNome);
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = `/eventos/${dados.eventoId}`;
  const ehAmanha = dados.diasRestantes <= 1;

  const assunto = ehAmanha
    ? `Lembrete: seu evento "${dados.eventoNome}" acontece amanhã!`
    : `Lembrete: seu evento "${dados.eventoNome}" acontece em ${dados.diasRestantes} dias`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      ${ehAmanha ? 'O grande dia está chegando!' : `Faltam apenas ${dados.diasRestantes} dias!`}
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Olá, ${organizadorEscapado}. O evento <strong>"${eventoEscapado}"</strong> está cada vez mais próximo.
    </p>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      ${ehAmanha
        ? 'Amanhã é o dia do seu evento! Revise o cronograma das atividades e os contatos dos fornecedores contratados para ter certeza de que tudo sairá perfeito.'
        : `Faltam ${dados.diasRestantes} dias para o evento ser realizado. Aproveite este momento para alinhar os últimos detalhes, conferir pendências e verificar o status das suas contratações.`
      }
    </p>

    <div style="background-color: #fcebe7; border-left: 4px solid #d9381e; padding: 14px 16px; border-radius: 6px; margin: 20px 0; font-size: 14px; color: #a82a14; line-height: 1.5;">
      Acesse sua área de eventos para visualizar o painel com tarefas, cronograma e mensagens com os fornecedores.
    </div>
  `;

  const conteudoTexto = `Olá, ${dados.organizadorNome || 'Organizador'}.

${ehAmanha ? 'O grande dia está chegando! O evento acontece amanhã.' : `Faltam apenas ${dados.diasRestantes} dias para o seu evento!` }

Evento: ${dados.eventoNome}

Acesse o Combina para revisar o cronograma, lista de tarefas e detalhes com os fornecedores contratados.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Ver detalhes do evento',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail conforme as preferências de lembretes de eventos do Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
