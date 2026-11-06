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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../../shared/guards/perfis.guard';
import { AtualizarRespostaRapidaDto } from '../dto/atualizar-resposta-rapida.dto';
import { CriarRespostaRapidaDto } from '../dto/criar-resposta-rapida.dto';
import { RespostasRapidasService } from '../service/respostas-rapidas.service';

@Controller('fornecedor/respostas-rapidas')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class RespostasRapidasController {
  constructor(private readonly service: RespostasRapidasService) {}

  @Get()
  async listar(
    @Req() req: RequestAutenticada,
    @Query('solicitacaoId') solicitacaoId?: string,
  ) {
    return this.service.listar(req.usuario.id, solicitacaoId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async criar(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarRespostaRapidaDto,
  ) {
    return this.service.criar(req.usuario.id, dto);
  }

  @Patch(':id')
  async atualizar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarRespostaRapidaDto,
  ) {
    return this.service.atualizar(req.usuario.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.service.deletar(req.usuario.id, id);
  }
}
