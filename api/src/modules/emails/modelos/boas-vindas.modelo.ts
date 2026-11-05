import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface BoasVindasDados {
  nome: string;
  siteUrl?: string;
}

export function modeloBoasVindas(dados: BoasVindasDados): EmailRenderizado {
  const nomeEscapado = escaparHtml(dados.nome || 'usuário');
  const assunto = 'Bem-vindo(a) ao Combina!';
  const siteUrl = dados.siteUrl || 'http://localhost:3000';

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Olá, ${nomeEscapado}! Ficamos muito felizes em ter você aqui.
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      O <strong>Combina</strong> foi criado para que planejar e realizar eventos seja uma experiência segura, transparente e sem dor de cabeça.
    </p>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Seja para encontrar os melhores profissionais para o seu grande dia ou para divulgar seus serviços para centenas de clientes, estamos com você do início ao fim com contratos claros e pagamentos protegidos.
    </p>
    <p style="margin: 0 0 8px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Pronto para começar?
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.nome || 'usuário'}! Ficamos muito felizes em ter você aqui.

O Combina foi criado para que planejar e realizar eventos seja uma experiência segura, transparente e sem dor de cabeça.

Seja para encontrar os melhores profissionais para o seu grande dia ou para divulgar seus serviços para centenas de clientes, estamos com você do início ao fim com contratos claros e pagamentos protegidos.

Pronto para começar?`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Começar a explorar',
    linkBotao: '/',
    motivoRodape: 'Você recebeu este e-mail porque criou uma conta na plataforma Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
