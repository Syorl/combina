import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { CriarFavoritoDto } from '../dto/criar-favorito.dto';
import { FiltroFavoritosDto } from '../dto/filtro-favoritos.dto';
import { RemoverFavoritoDto } from '../dto/remover-favorito.dto';
import { FavoritosService, type ItemFavoritoResposta } from '../service/favoritos.service';

@Controller('favoritos')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class FavoritosController {
  constructor(private readonly favoritosService: FavoritosService) {}

  @Post(':fornecedorId')
  async favoritar(
    @Req() req: RequestAutenticada,
    @Param('fornecedorId', ParseUUIDPipe) fornecedorId: string,
    @Body() dto: CriarFavoritoDto,
  ) {
    return this.favoritosService.favoritar(req.usuario.id, fornecedorId, dto);
  }

  @Delete(':fornecedorId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async desfavoritar(
    @Req() req: RequestAutenticada,
    @Param('fornecedorId', ParseUUIDPipe) fornecedorId: string,
    @Query() query: RemoverFavoritoDto,
  ): Promise<void> {
    await this.favoritosService.desfavoritar(req.usuario.id, fornecedorId, query.eventoId);
  }

  @Get()
  async listar(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroFavoritosDto,
  ): Promise<RespostaPaginada<ItemFavoritoResposta>> {
    return this.favoritosService.listar(req.usuario.id, filtro);
  }
}
