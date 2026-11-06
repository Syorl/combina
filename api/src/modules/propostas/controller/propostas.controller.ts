import {
  BadRequestException,
  Body,
  Controller,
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
import { PerfilUsuario, type Proposta } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import type { ContratacaoProjetada } from '../../contratacoes/repository/contratacao.select';
import { AceitarPropostaDto } from '../dto/aceitar-proposta.dto';
import { CriarPropostaDto } from '../dto/criar-proposta.dto';
import { PropostasService, type PropostaComparada } from '../service/propostas.service';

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
  ): Promise<Array<Proposta & { respondeuEmMinutos: number }>> {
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
    @Body() dto: AceitarPropostaDto,
  ): Promise<ContratacaoProjetada> {
    return this.propostas.aceitar(req.usuario.id, id, dto.codigoCupom);
  }

  @Get('eventos/:id/propostas/comparar')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  comparar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('ids') idsParam?: string,
  ): Promise<PropostaComparada[]> {
    if (!idsParam || typeof idsParam !== 'string') {
      throw new BadRequestException('Parâmetro ids é obrigatório (ex: ?ids=uuid1,uuid2).');
    }
    const ids = idsParam
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    for (const itemId of ids) {
      if (!uuidRegex.test(itemId)) {
        throw new BadRequestException(`ID inválido: ${itemId}`);
      }
    }

    return this.propostas.compararPropostas(req.usuario.id, id, ids);
  }
}
