import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario, type Proposta } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import type { ContratacaoProjetada } from '../../contratacoes/repository/contratacao.select';
import { AceitarPropostaDto } from '../dto/aceitar-proposta.dto';
import { CriarPropostaDto } from '../dto/criar-proposta.dto';
import { PropostasService } from '../service/propostas.service';

@Controller()
export class PropostasController {
  constructor(private readonly propostas: PropostasService) {}

  @Post('solicitacoes/:id/propostas')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  criar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CriarPropostaDto,
  ): Promise<Proposta> {
    return this.propostas.criar(req.usuario.id, id, dto);
  }

  @Get('solicitacoes/:id/propostas')
  @UseGuards(JwtAuthGuard)
  listarPorSolicitacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Proposta[]> {
    return this.propostas.listarPorSolicitacao(req.usuario.id, id);
  }

  @Post('propostas/:id/recusar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  recusar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<Proposta> {
    return this.propostas.recusar(req.usuario.id, id);
  }

  @Post('propostas/:id/aceitar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  aceitar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: AceitarPropostaDto,
  ): Promise<ContratacaoProjetada> {
    return this.propostas.aceitar(req.usuario.id, id);
  }
}
