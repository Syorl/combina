import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AvaliacoesItensService } from './avaliacoes-itens.service';
import { AvaliarItensDto } from './dto/avaliar-itens.dto';

interface RequestComUsuario {
  usuario: {
    id: string;
    email: string;
    perfil: PerfilUsuario;
  };
}

@Controller()
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class AvaliarItensController {
  constructor(private readonly avaliacoesItensService: AvaliacoesItensService) {}

  @Post('agora/pedidos/:id/avaliar-itens')
  @HttpCode(HttpStatus.OK)
  async avaliarItensPedido(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AvaliarItensDto,
  ) {
    return this.avaliacoesItensService.avaliarItensPedidoAgora(req.usuario.id, id, dto);
  }

  @Post('contratacoes/:id/avaliar-itens')
  @HttpCode(HttpStatus.OK)
  async avaliarItensContratacao(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AvaliarItensDto,
  ) {
    return this.avaliacoesItensService.avaliarItensContratacao(req.usuario.id, id, dto);
  }
}
