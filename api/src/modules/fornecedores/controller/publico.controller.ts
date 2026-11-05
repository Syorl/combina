import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { FiltroPublicoFornecedoresDto } from '../dto/filtro-publico-fornecedores.dto';
import type {
  AvaliacaoPublicaItem,
  VitrinePublicaItem,
} from '../repository/fornecedores.repository';
import {
  FornecedoresService,
  type FornecedorVitrinePublica,
} from '../service/fornecedores.service';

@Controller('publico')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class PublicoController {
  constructor(private readonly fornecedores: FornecedoresService) {}

  @Get('fornecedores')
  listarFornecedores(
    @Query() filtro: FiltroPublicoFornecedoresDto,
  ): Promise<RespostaPaginada<FornecedorVitrinePublica>> {
    return this.fornecedores.listarVitrinePublica(filtro);
  }

  @Get('fornecedores/:id')
  buscarLoja(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<FornecedorVitrinePublica> {
    return this.fornecedores.buscarLojaPublica(id);
  }

  @Get('fornecedores/:id/avaliacoes')
  listarAvaliacoes(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<AvaliacaoPublicaItem>> {
    return this.fornecedores.listarAvaliacoesPublicas(id, paginacao);
  }

  @Get('vitrines')
  listarVitrines(): Promise<VitrinePublicaItem[]> {
    return this.fornecedores.listarVitrinesPublicas();
  }
}
