import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Bairro } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { BuscarBairrosDto } from '../dto/buscar-bairros.dto';
import { BuscarLocalidadeDto } from '../dto/buscar-localidade.dto';
import { CoordenadasProximaDto } from '../dto/coordenadas-proxima.dto';
import { CriarBairroDto } from '../dto/criar-bairro.dto';
import type {
  BairroResposta,
  LocalidadeProximaResposta,
  LocalidadeResposta,
} from '../repository/localidades.repository';
import { LocalidadesService } from '../service/localidades.service';
import type { EnderecoCepResposta } from '../service/via-cep.service';

@Controller('localidades')
export class LocalidadesController {
  constructor(private readonly localidadesService: LocalidadesService) {}

  @Get('cep/:cep')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  buscarPorCep(@Param('cep') cep: string): Promise<EnderecoCepResposta> {
    const cepLimpo = (cep || '').replace(/\D/g, '');
    if (cepLimpo.length !== 8) {
      throw new BadRequestException('CEP inválido. Deve conter 8 dígitos.');
    }
    return this.localidadesService.consultarCep(cep);
  }

  @Get('bairros')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  buscarBairros(@Query() dto: BuscarBairrosDto): Promise<BairroResposta[]> {
    return this.localidadesService.buscarBairros(dto.municipioId, dto.busca);
  }

  @Post('bairros')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  criarBairro(@Body() dto: CriarBairroDto): Promise<Bairro> {
    return this.localidadesService.obterOuCriarBairro(dto.municipioId, dto.nome);
  }

  @Get('proxima')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  buscarMaisProxima(@Query() dto: CoordenadasProximaDto): Promise<LocalidadeProximaResposta> {
    return this.localidadesService.buscarMaisProxima(dto.lat, dto.lng);
  }

  @Get(':codigoIbge')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async buscarPorCodigo(
    @Param('codigoIbge', ParseIntPipe) codigoIbge: number,
  ): Promise<LocalidadeResposta> {
    const m = await this.localidadesService.buscarPorCodigo(codigoIbge);
    return {
      codigoIbge: m.codigoIbge,
      nome: m.nome,
      uf: m.uf,
      latitude: Number(m.latitude),
      longitude: Number(m.longitude),
      capital: m.capital,
    };
  }

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  buscar(@Query() dto: BuscarLocalidadeDto): Promise<LocalidadeResposta[]> {
    return this.localidadesService.buscar(dto.busca);
  }
}
