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
import { ConvidarMembroDto } from '../dto/equipe.dto';
import { EquipeService } from '../service/equipe.service';

@Controller()
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class EquipeController {
  constructor(private readonly equipe: EquipeService) {}

  @Post('eventos/:id/equipe/convites')
  @HttpCode(HttpStatus.ACCEPTED)
  convidar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ConvidarMembroDto) {
    return this.equipe.convidar(req.usuario.id, id, dto.email);
  }

  @Get('eventos/:id/equipe')
  listar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.equipe.listarEquipe(req.usuario.id, id);
  }

  @Delete('eventos/:id/equipe/:membroId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('membroId', ParseUUIDPipe) membroId: string,
  ): Promise<void> {
    return this.equipe.removerMembro(req.usuario.id, id, membroId);
  }

  @Post('eventos/:id/equipe/sair')
  @HttpCode(HttpStatus.NO_CONTENT)
  sair(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.equipe.sair(req.usuario.id, id);
  }

  @Get('convites')
  listarConvites(@Req() req: RequestAutenticada) {
    return this.equipe.listarConvites(req.usuario.id);
  }

  @Post('convites/:id/aceitar')
  @HttpCode(HttpStatus.NO_CONTENT)
  aceitar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.equipe.aceitar(req.usuario.id, id);
  }

  @Post('convites/:id/recusar')
  @HttpCode(HttpStatus.NO_CONTENT)
  recusar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.equipe.recusar(req.usuario.id, id);
  }
}
