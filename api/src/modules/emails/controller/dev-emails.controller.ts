import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { EmailsService, MODELOS_VALIDOS } from '../service/emails.service';
import { DADOS_EXEMPLO_MODELOS } from '../modelos/dados-exemplo';

@Controller('dev/emails')
export class DevEmailsController {
  constructor(private readonly emailsService: EmailsService) {}

  private exigirForaDeProducao(): void {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException('Esta rota não está disponível em ambiente de produção.');
    }
  }

  @Get()
  listarModelos(@Res() res: Response): void {
    this.exigirForaDeProducao();

    const siteUrl = this.emailsService.obterSiteUrl();
    const linksHtml = MODELOS_VALIDOS.map((modelo) => {
      return `<li style="margin: 8px 0;">
        <a href="/dev/emails/${modelo}" style="color: #d9381e; font-weight: 600; text-decoration: none;">
          ${modelo}
        </a>
      </li>`;
    }).join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Combina — Pré-visualização de Modelos de E-mail</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f4f5f7; color: #16181d; padding: 40px; margin: 0; }
    .card { background: #fff; max-width: 600px; margin: 0 auto; padding: 32px; border-radius: 12px; border: 1px solid #e3e5ea; }
    h1 { font-size: 20px; font-weight: 800; color: #16181d; margin-top: 0; }
    p { font-size: 14px; color: #5b6170; }
    ul { list-style: none; padding: 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Pré-visualização de E-mails — Combina</h1>
    <p>Selecione um modelo abaixo para visualizar a renderização com dados de exemplo:</p>
    <ul>${linksHtml}</ul>
  </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  }

  @Get(':modelo')
  renderizarModelo(
    @Param('modelo') modeloParam: string,
    @Res() res: Response,
  ): void {
    this.exigirForaDeProducao();

    const modelo = this.emailsService.normalizarNomeModelo(modeloParam);
    const dadosExemplo = DADOS_EXEMPLO_MODELOS[modelo];

    if (!dadosExemplo) {
      throw new NotFoundException(
        `Modelo de e-mail '${modeloParam}' não encontrado. Modelos disponíveis: ${MODELOS_VALIDOS.join(', ')}`,
      );
    }

    const renderizado = this.emailsService.renderizarModelo(modelo, dadosExemplo);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderizado.html);
  }
}
