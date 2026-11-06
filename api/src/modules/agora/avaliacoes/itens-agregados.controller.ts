import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { AvaliacoesItensService } from './avaliacoes-itens.service';

@Controller('agora')
export class ItensAgregadosController {
  constructor(private readonly avaliacoesItensService: AvaliacoesItensService) {}

  @Get('itens/:id/avaliacoes')
  async obterAgregados(@Param('id', ParseUUIDPipe) id: string) {
    return this.avaliacoesItensService.obterAgregadosItem(id);
  }

  @Get('fornecedores/:id/cardapio')
  async obterCardapio(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('ordenacao') ordenacao?: string,
  ) {
    return this.avaliacoesItensService.obterCardapioComAgregados(id, ordenacao);
  }
}
