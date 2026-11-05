import { montarLinkSeguro } from '../util/escape.util';

export interface LayoutBaseParams {
  siteUrl: string;
  tituloCabecalho?: string;
  conteudoHtml: string;
  conteudoTexto: string;
  textoBotao?: string;
  linkBotao?: string;
  motivoRodape: string;
}

export interface EmailRenderizado {
  assunto: string;
  html: string;
  texto: string;
}

/**
 * Renderiza o e-mail completo encapsulado no layout padrão do Combina.
 * Totalmente compatível com clientes de e-mail modernos e legados (Gmail, Outlook, Apple Mail).
 */
export function renderizarLayoutBase(params: LayoutBaseParams): { html: string; texto: string } {
  const siteUrl = (params.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const logoUrl = `${siteUrl}/icones/icone-192.png`;
  const linkPreferencias = montarLinkSeguro('/conta/notificacoes', siteUrl);

  const linkAcaoSeguro = params.linkBotao ? montarLinkSeguro(params.linkBotao, siteUrl) : null;

  const botaoHtml = (params.textoBotao && linkAcaoSeguro) ? `
    <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin: 28px 0 20px 0;">
      <tr>
        <td align="center" style="border-radius: 8px; background-color: #d9381e;">
          <a href="${linkAcaoSeguro}" target="_blank" style="display: inline-block; padding: 13px 26px; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 8px; background-color: #d9381e;">
            ${params.textoBotao}
          </a>
        </td>
      </tr>
    </table>
  ` : '';

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="pt-BR">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>Combina</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    body { margin: 0; padding: 0; width: 100% !important; background-color: #f4f5f7; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f5f7; color: #16181d;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" role="presentation" style="background-color: #f4f5f7; table-layout: fixed;">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <!-- Container Principal (Max 600px) -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" role="presentation" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e3e5ea; overflow: hidden; box-shadow: 0 1px 3px rgba(22, 24, 29, 0.05);">
          <!-- Cabeçalho com Logo Combina -->
          <tr>
            <td align="left" style="padding: 24px 32px; border-bottom: 1px solid #ecedf1; background-color: #ffffff;">
              <table border="0" cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td style="vertical-align: middle;">
                    <a href="${siteUrl}" target="_blank" style="text-decoration: none; display: inline-flex; align-items: center;">
                      <img src="${logoUrl}" width="34" height="34" alt="Combina" style="display: block; border-radius: 7px; width: 34px; height: 34px;" />
                    </a>
                  </td>
                  <td style="vertical-align: middle; padding-left: 10px;">
                    <span style="font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 20px; font-weight: 800; color: #16181d; letter-spacing: -0.5px;">combina</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Conteúdo -->
          <tr>
            <td style="padding: 32px; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; line-height: 1.6; color: #16181d;">
              ${params.conteudoHtml}
              ${botaoHtml}
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding: 24px 32px; background-color: #fafbfc; border-top: 1px solid #ecedf1; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.5; color: #5b6170;">
              <p style="margin: 0 0 8px 0;">${params.motivoRodape}</p>
              <p style="margin: 0;">
                <a href="${linkPreferencias}" target="_blank" style="color: #d9381e; text-decoration: underline; font-weight: 600;">Gerenciar preferências de notificação</a>
                &nbsp;&bull;&nbsp;
                <a href="${siteUrl}" target="_blank" style="color: #5b6170; text-decoration: none;">combina.app</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const botaoTexto = (params.textoBotao && linkAcaoSeguro)
    ? `\n\n[ ${params.textoBotao} ]\nAcesse: ${linkAcaoSeguro}`
    : '';

  const texto = `Combina
--------------------------------------------------

${params.conteudoTexto}${botaoTexto}

--------------------------------------------------
${params.motivoRodape}
Preferências de notificação: ${linkPreferencias}
`;

  return { html, texto };
}
