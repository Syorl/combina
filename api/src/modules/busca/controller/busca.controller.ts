import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { BuscarDto } from '../dto/buscar.dto';
import { BuscaService } from '../service/busca.service';

@Controller('busca')
@UseGuards(JwtAuthGuard)
export class BuscaController {
  constructor(private readonly buscaService: BuscaService) {}

  // A busca dispara a cada pausa na digitação: 60 por minuto.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get()
  async buscar(@Req() req: RequestAutenticada, @Query() dto: BuscarDto) {
    return this.buscaService.buscar(req.usuario, dto.q);
  }
}
