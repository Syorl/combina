import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { FotoPerfilService } from '../service/foto-perfil.service';

/** Entrega as fotos de perfil: só UUID.webp (validado), tipo fixo e sem reinterpretação pelo navegador. */
@Controller('arquivos/perfil')
export class ArquivosPerfilController {
  constructor(private readonly fotos: FotoPerfilService) {}

  @Get(':arquivo')
  async servir(@Param('arquivo') arquivo: string, @Res() res: Response): Promise<void> {
    const aberto = await this.fotos.abrir(arquivo);
    if (!aberto) throw new NotFoundException();
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Content-Length', String(aberto.tamanho));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    aberto.fluxo.on('error', () => res.destroy());
    aberto.fluxo.pipe(res);
  }
}
