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
import type { Avaliacao } from '../../../generated/prisma/client';
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { CriarAvaliacaoDto } from '../dto/criar-avaliacao.dto';
import type { AvaliacaoDoFornecedor } from '../repository/avaliacoes.repository';
import { AvaliacoesService } from '../service/avaliacoes.service';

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

  @Get('fornecedores/:id/avaliacoes')
  listarPorFornecedor(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<AvaliacaoDoFornecedor>> {
    return this.avaliacoes.listarPorFornecedor(id, paginacao);
  }
}
