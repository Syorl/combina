import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AvaliacoesItensService } from './avaliacoes-itens.service';

@Controller('admin/avaliacoes-itens')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminAvaliacoesItensController {
  constructor(private readonly avaliacoesItensService: AvaliacoesItensService) {}

  @Post(':id/ocultar')
  @HttpCode(HttpStatus.OK)
  async ocultar(@Param('id', ParseUUIDPipe) id: string) {
    return this.avaliacoesItensService.ocultarAvaliacaoItem(id);
  }

  @Post(':id/desocultar')
  @HttpCode(HttpStatus.OK)
  async desocultar(@Param('id', ParseUUIDPipe) id: string) {
    return this.avaliacoesItensService.desocultarAvaliacaoItem(id);
  }
}
