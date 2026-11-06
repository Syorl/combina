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
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { CriarOfertaAgoraDto } from '../dto/criar-oferta-agora.dto';
import { type OfertaAgoraResposta, OfertasAgoraService } from '../service/ofertas-agora.service';

@Controller('agora/fornecedor')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class AgoraExtrasFornecedorController {
  constructor(private readonly ofertasService: OfertasAgoraService) {}

  @Get('ofertas')
  listarMinhasOfertas(@Req() req: RequestAutenticada): Promise<OfertaAgoraResposta[]> {
    return this.ofertasService.listarOfertasDoFornecedor(req.usuario.id);
  }

  @Post('ofertas')
  criarOferta(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarOfertaAgoraDto,
  ): Promise<OfertaAgoraResposta> {
    return this.ofertasService.criarOferta(req.usuario.id, dto);
  }

  @Delete('ofertas/:id')
  @HttpCode(HttpStatus.OK)
  removerOferta(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ mensagem: string }> {
    return this.ofertasService.removerOferta(req.usuario.id, id);
  }
}
