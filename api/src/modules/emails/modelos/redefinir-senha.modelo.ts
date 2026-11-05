import { escaparHtml } from '../util/escape.util';
import { renderizarLayoutBase, type EmailRenderizado } from './layout-base';

export interface RedefinirSenhaDados {
  nome: string;
  token: string;
  linkRedefinicao?: string;
  siteUrl?: string;
}

export function modeloRedefinirSenha(dados: RedefinirSenhaDados): EmailRenderizado {
  const nomeEscapado = escaparHtml(dados.nome || 'usuário');
  const assunto = 'Redefinição de senha — Combina';
  const siteUrl = dados.siteUrl || 'http://localhost:3000';
  const link = dados.linkRedefinicao || `/auth/redefinir-senha?token=${dados.token}`;

  const conteudoHtml = `
    <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 800; color: #16181d; line-height: 1.3;">
      Olá, ${nomeEscapado}.
    </h1>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Recebemos um pedido para redefinir a senha da sua conta no <strong>Combina</strong>.
    </p>
    <p style="margin: 0 0 16px 0; color: #3f4450; font-size: 15px; line-height: 1.6;">
      Para criar uma nova senha de acesso, clique no botão abaixo. Por motivos de segurança, este link expira em <strong>30 minutos</strong>.
    </p>
    <div style="background-color: #fff1db; border-left: 4px solid #8a4b00; padding: 12px 16px; border-radius: 6px; margin: 20px 0; font-size: 13px; color: #8a4b00; line-height: 1.5;">
      Se você não solicitou a redefinição de senha, nenhuma ação é necessária: sua senha atual continua protegida.
    </div>
  `;

  const conteudoTexto = `Olá, ${dados.nome || 'usuário'}.

Recebemos um pedido para redefinir a senha da sua conta no Combina.

Para criar uma nova senha, acesse o link de redefinição. Por motivos de segurança, este link expira em 30 minutos.

Se você não solicitou a redefinição de senha, nenhuma ação é necessária: sua senha atual continua protegida.`;

  const layout = renderizarLayoutBase({
    siteUrl,
    conteudoHtml,
    conteudoTexto,
    textoBotao: 'Criar nova senha',
    linkBotao: link,
    motivoRodape: 'Você recebeu este e-mail porque foi solicitada a redefinição de senha da sua conta Combina.',
  });

  return {
    assunto,
    html: layout.html,
    texto: layout.texto,
  };
}
