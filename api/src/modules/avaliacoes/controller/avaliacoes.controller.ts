import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario, type Avaliacao } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { CriarAvaliacaoDto } from '../dto/criar-avaliacao.dto';
import { ResponderAvaliacaoDto } from '../dto/responder-avaliacao.dto';
import {
  AvaliacoesService,
  type RespostaAvaliacoesComIndicadores,
} from '../service/avaliacoes.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class AvaliacoesController {
  constructor(private readonly avaliacoes: AvaliacoesService) {}

  @Post('contratacoes/:id/avaliacoes')
  avaliar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CriarAvaliacaoDto,
  ): Promise<Avaliacao> {
    return this.avaliacoes.criar(req.usuario.id, id, dto);
  }

  @Get('contratacoes/:id/avaliacoes')
  listarPorContratacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Avaliacao[]> {
    return this.avaliacoes.listarPorContratacao(req.usuario.id, id);
  }

  @Post('avaliacoes/:id/resposta')
  @UseGuards(PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  responder(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResponderAvaliacaoDto,
  ): Promise<Avaliacao> {
    return this.avaliacoes.responder(req.usuario.id, id, dto);
  }

  @Get('fornecedores/:id/avaliacoes')
  listarPorFornecedor(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaAvaliacoesComIndicadores> {
    return this.avaliacoes.listarPorFornecedor(id, paginacao);
  }
}
