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
import { AvaliacoesAgoraService } from './avaliacoes-agora.service';
import { AvaliarPedidoAgoraDto } from './dto/avaliar-pedido-agora.dto';

interface RequestComUsuario {
  usuario: {
    id: string;
    email: string;
    perfil: PerfilUsuario;
  };
}

@Controller('agora/pedidos')
@UseGuards(JwtAuthGuard)
export class AvaliacoesAgoraController {
  constructor(private readonly avaliacoesService: AvaliacoesAgoraService) {}

  @Post(':id/avaliar')
  @HttpCode(HttpStatus.OK)
  async avaliar(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AvaliarPedidoAgoraDto,
  ) {
    return this.avaliacoesService.avaliarPedido(req.usuario.id, id, dto);
  }
}
