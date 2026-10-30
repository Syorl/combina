import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarFotoDto, EnviarFotoDto, ReordenarFotosDto } from '../dto/portfolio.dto';
import { TAMANHO_MAXIMO_BYTES } from '../service/imagem';
import { PortfolioService, type FotoDoDono } from '../service/portfolio.service';

/** Portfólio do fornecedor logado. As rotas fixas (`ordem`) vêm antes das com `:id`. */
@Controller('fornecedores/portfolio')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class PortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get()
  listar(@Req() req: RequestAutenticada): Promise<{ limite: number; fotos: FotoDoDono[] }> {
    return this.portfolio.listar(req.usuario.id);
  }

  /** Multipart, campo `arquivo`. O limite de tamanho é aplicado pelo multer antes de a imagem ir inteira para a memória. */
  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { fileSize: TAMANHO_MAXIMO_BYTES, files: 1, fields: 5, parts: 7 },
    }),
  )
  enviar(
    @Req() req: RequestAutenticada,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @Body() dto: EnviarFotoDto,
  ): Promise<FotoDoDono> {
    return this.portfolio.enviar(req.usuario.id, arquivo, dto);
  }

  @Put('ordem')
  reordenar(@Req() req: RequestAutenticada, @Body() dto: ReordenarFotosDto): Promise<{ limite: number; fotos: FotoDoDono[] }> {
    return this.portfolio.reordenar(req.usuario.id, dto.ids);
  }

  @Patch(':id')
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarFotoDto,
  ): Promise<FotoDoDono> {
    return this.portfolio.atualizar(req.usuario.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.portfolio.remover(req.usuario.id, id);
  }
}
