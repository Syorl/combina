import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { AvaliacoesItensService } from './avaliacoes-itens.service';

@Controller('agora/itens')
export class ItensAgregadosController {
  constructor(private readonly avaliacoesItensService: AvaliacoesItensService) {}

  @Get(':id/avaliacoes')
  async obterAgregados(@Param('id', ParseUUIDPipe) id: string) {
    return this.avaliacoesItensService.obterAgregadosItem(id);
  }
}
