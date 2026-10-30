import { Controller, Get, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { BuscarLocalidadeDto } from '../dto/buscar-localidade.dto';
import { CoordenadasProximaDto } from '../dto/coordenadas-proxima.dto';
import { LocalidadesService } from '../service/localidades.service';
import type {
  LocalidadeProximaResposta,
  LocalidadeResposta,
} from '../repository/localidades.repository';

@Controller('localidades')
export class LocalidadesController {
  constructor(private readonly localidadesService: LocalidadesService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  buscar(@Query() dto: BuscarLocalidadeDto): Promise<LocalidadeResposta[]> {
    return this.localidadesService.buscar(dto.busca);
  }

  @Get('proxima')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  buscarMaisProxima(@Query() dto: CoordenadasProximaDto): Promise<LocalidadeProximaResposta> {
    return this.localidadesService.buscarMaisProxima(dto.lat, dto.lng);
  }
}
