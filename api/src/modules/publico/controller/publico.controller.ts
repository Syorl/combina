import { Controller, Get } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PublicoService } from '../service/publico.service';

@Controller('publico')
export class PublicoController {
  constructor(private readonly publicoService: PublicoService) {}

  @Get('estatisticas')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  obterEstatisticas() {
    return this.publicoService.obterEstatisticas();
  }
}
