import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { MarcaFornecedorService, TAMANHO_MAXIMO_MARCA, type TipoMarca } from '../service/marca-fornecedor.service';

function tipoDe(valor: string): TipoMarca {
  if (valor !== 'logo' && valor !== 'capa') throw new BadRequestException('Use "logo" ou "capa".');
  return valor;
}

/** Logo e capa da loja do fornecedor logado (multipart, campo `arquivo`, até 5 MB). */
@Controller('fornecedores/marca')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class MarcaFornecedorController {
  constructor(private readonly marca: MarcaFornecedorService) {}

  @Post(':tipo')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('arquivo', { storage: memoryStorage(), limits: { fileSize: TAMANHO_MAXIMO_MARCA, files: 1, fields: 0, parts: 2 } }),
  )
  enviar(@Req() req: RequestAutenticada, @Param('tipo') tipo: string, @UploadedFile() arquivo: Express.Multer.File | undefined) {
    return this.marca.enviar(req.usuario.id, tipoDe(tipo), arquivo);
  }

  @Delete(':tipo')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remover(@Req() req: RequestAutenticada, @Param('tipo') tipo: string): Promise<void> {
    await this.marca.remover(req.usuario.id, tipoDe(tipo));
  }
}

/** Entrega logos e capas: só UUID.webp (validado), tipo fixo e sem reinterpretação pelo navegador. Públicas, como a loja. */
@Controller('arquivos/marca')
export class ArquivosMarcaController {
  constructor(private readonly marca: MarcaFornecedorService) {}

  @Get(':arquivo')
  async servir(@Param('arquivo') arquivo: string, @Res() res: Response): Promise<void> {
    const aberto = await this.marca.abrir(arquivo);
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
