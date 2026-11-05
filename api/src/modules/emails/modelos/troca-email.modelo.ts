import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface TrocaEmailDados {
  nome: string;
  token?: string;
  novoEmail?: string;
  linkConfirmacao?: string;
  ehAvisoAntigo?: boolean;
  siteUrl?: string;
}

export function modeloTrocaEmail(dados: TrocaEmailDados): EmailRenderizado {
  const nomeEscapado = escaparHtml(dados.nome || 'usuário');
  const siteUrl = dados.siteUrl || 'http://localhost:3000';

  if (dados.ehAvisoAntigo) {
    const novoEmailEscapado = escaparHtml(dados.novoEmail || 'novo endereço');
    const assunto = 'O e-mail da sua conta foi alterado — Combina';

    const conteudoHtml = `
      <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
        Olá, ${nomeEscapado}.
      </h1>
      <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
        O endereço de e-mail associado à sua conta no <strong>Combina</strong> foi alterado para <strong>${novoEmailEscapado}</strong>.
      </p>
      <div style="background-color: #fdecea; border-left: 4px solid #b42318; padding: 12px 16px; border-radius: 6px; margin: 20px 0; font-size: 13px; color: #8e1b12; line-height: 1.5;">
        <strong>Importante:</strong> Se não foi você quem realizou esta troca, redefina sua senha imediatamente e entre em contato com o suporte do Combina.
      </div>
    `;

    const conteudoTexto = `Olá, ${dados.nome || 'usuário'}.

O endereço de e-mail da sua conta no Combina foi alterado para ${dados.novoEmail || 'novo endereço'}.

Se não foi você quem realizou esta alteração, redefina sua senha imediatamente e procure o suporte do Combina.`;

    const layout = renderizarLayoutBase({
      siteUrl,
      conteudoHtml,
      conteudoTexto,
      textoBotao: 'Acessar minha conta',
      linkBotao: '/conta/perfil',
      motivoRodape: 'Você recebeu este e-mail de segurança sobre a alteração do endereço da sua conta Combina.',
    });

    return { assunto, html: layout.html, texto: layout.texto };
  }

  // Confirmação no novo e-mail
  const assunto = 'Confirme o seu novo e-mail no Combina';
  const link = dados.linkConfirmacao || `/conta/confirmar-email?token=${dados.token}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Olá, ${nomeEscapado}.
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Você solicitou a alteração do e-mail da sua conta no <strong>Combina</strong> para este endereço.
    </p>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Para confirmar a mudança e ativar este e-mail para acesso, clique no botão abaixo. O link é válido por <strong>1 hora</strong>.
    </p>
    <p style="margin: 0 0 8px 0; font-size: 13px; color: #5b6170; line-height: 1.5;">
      Se não foi você quem solicitou, pode desconsiderar esta mensagem: seu e-mail anterior continuará ativo sem alterações.
    </p>
  `;

  const conteudoTexto = `Olá, ${dados.nome || 'usuário'}.

Você solicitou a alteração do e-mail da sua conta no Combina para este endereço.

Para confirmar a mudança, acesse o link de confirmação. O link é válido por 1 hora.

Se não foi você quem solicitou, desconsidere: seu e-mail anterior continuará ativo.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Confirmar novo e-mail',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail porque foi solicitada a troca de e-mail na sua conta Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
