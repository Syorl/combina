import { Controller, Get, NotFoundException, Param, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtOpcionalGuard } from '../../../shared/guards/jwt-opcional.guard';
import type { RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { ArmazenamentoService } from '../service/armazenamento.service';
import { PortfolioService } from '../service/portfolio.service';

/**
 * Entrega os arquivos do portfólio. O nome é validado (só UUID.webp), o tipo é fixo e o navegador não pode
 * reinterpretá-lo (`nosniff`). Fotos públicas têm cache longo (o nome muda se o arquivo mudar);
 * as pendentes, vistas só pelo dono, não ficam em cache compartilhado.
 */
@Controller('arquivos/portfolio')
export class ArquivosController {
  constructor(
    private readonly portfolio: PortfolioService,
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  @Get(':arquivo')
  @UseGuards(JwtOpcionalGuard)
  async servir(@Req() req: RequestAutenticada, @Param('arquivo') arquivo: string, @Res() res: Response): Promise<void> {
    if (!(await this.portfolio.podeServir(arquivo, req.usuario?.id))) throw new NotFoundException();
    const aberto = await this.armazenamento.abrir(arquivo);
    if (!aberto) throw new NotFoundException();

    const dono = Boolean(req.usuario) && !(await this.portfolio.podeServir(arquivo, undefined));
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Content-Length', String(aberto.tamanho));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Cache-Control', dono ? 'private, max-age=300' : 'public, max-age=31536000, immutable');
    aberto.fluxo.on('error', () => res.destroy());
    aberto.fluxo.pipe(res);
  }
}
