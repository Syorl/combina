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
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../../shared/guards/perfis.guard';
import { AtualizarModeloPropostaDto } from '../dto/atualizar-modelo-proposta.dto';
import { CriarModeloPropostaDto } from '../dto/criar-modelo-proposta.dto';
import { ModelosPropostaService } from '../service/modelos-proposta.service';

@Controller('fornecedor/modelos-proposta')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class ModelosPropostaController {
  constructor(private readonly service: ModelosPropostaService) {}

  @Get()
  async listar(@Req() req: RequestAutenticada) {
    return this.service.listar(req.usuario.id);
  }

  @Get(':id')
  async buscarPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.buscarPorId(req.usuario.id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async criar(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarModeloPropostaDto,
  ) {
    return this.service.criar(req.usuario.id, dto);
  }

  @Patch(':id')
  async atualizar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarModeloPropostaDto,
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
