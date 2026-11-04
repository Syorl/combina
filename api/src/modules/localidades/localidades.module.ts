import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { LocalidadesController } from './controller/localidades.controller';
import { LocalidadesRepository } from './repository/localidades.repository';
import { GeocodificacaoService } from './service/geocodificacao.service';
import { LocalidadesService } from './service/localidades.service';
import { NominatimLimitadorService } from './service/nominatim-limitador.service';
import { ViaCepService } from './service/via-cep.service';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [LocalidadesController],
  providers: [
    LocalidadesService,
    LocalidadesRepository,
    ViaCepService,
    NominatimLimitadorService,
    GeocodificacaoService,
  ],
  exports: [
    LocalidadesService,
    LocalidadesRepository,
    ViaCepService,
    NominatimLimitadorService,
    GeocodificacaoService,
  ],
})
export class LocalidadesModule {}
