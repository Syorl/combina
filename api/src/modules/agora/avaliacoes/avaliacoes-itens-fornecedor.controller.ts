import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AvaliacoesItensService } from './avaliacoes-itens.service';
import { ResponderAvaliacaoItemDto } from './dto/responder-avaliacao-item.dto';

interface RequestComUsuario {
  usuario: {
    id: string;
    email: string;
    perfil: PerfilUsuario;
  };
}

@Controller('fornecedor/avaliacoes-itens')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class AvaliacoesItensFornecedorController {
  constructor(private readonly avaliacoesItensService: AvaliacoesItensService) {}

  @Get()
  async obterPainel(
    @Request() req: RequestComUsuario,
    @Query('itemId') itemId?: string,
    @Query('estrelas') estrelas?: string,
  ) {
    const estrelasNum = estrelas ? parseInt(estrelas, 10) : undefined;
    return this.avaliacoesItensService.obterPainelCriticasEElogios(req.usuario.id, {
      itemId,
      estrelas: !isNaN(estrelasNum as number) ? estrelasNum : undefined,
    });
  }

  @Post(':id/responder')
  @HttpCode(HttpStatus.OK)
  async responder(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResponderAvaliacaoItemDto,
  ) {
    return this.avaliacoesItensService.responderComentario(req.usuario.id, id, dto.resposta);
  }
}
