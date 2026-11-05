import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface ConfirmarEmailDados {
  nome: string;
  token: string;
  linkConfirmacao?: string;
  siteUrl?: string;
}

export function modeloConfirmarEmail(dados: ConfirmarEmailDados): EmailRenderizado {
  const nomeEscapado = escaparHtml(dados.nome || 'usuário');
  const assunto = 'Confirme o seu e-mail no Combina';
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = dados.linkConfirmacao || `/auth/confirmar-email?token=${dados.token}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Olá, ${nomeEscapado}!
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Para garantir a segurança da sua conta e começar a aproveitar todos os recursos do Combina, por favor confirme o seu endereço de e-mail.
    </p>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Clique no botão abaixo para concluir a verificação. Este link é válido por <strong>24 horas</strong>.
    </p>
    <p style="margin: 0 0 8px 0; font-size: 13px; color: #5b6170; line-height: 1.5;">
      Se você não criou uma conta no Combina, pode ignorar esta mensagem com segurança.
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.nome || 'usuário'}!

Para garantir a segurança da sua conta e começar a aproveitar todos os recursos do Combina, por favor confirme o seu endereço de e-mail.

Este link é válido por 24 horas. Se você não criou uma conta no Combina, ignore esta mensagem.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Confirmar meu e-mail',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail para validar o endereço cadastrado na sua conta Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
