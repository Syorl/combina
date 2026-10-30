import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { LocalidadesController } from './controller/localidades.controller';
import { LocalidadesRepository } from './repository/localidades.repository';
import { LocalidadesService } from './service/localidades.service';

@Module({
  imports: [PrismaModule],
  controllers: [LocalidadesController],
  providers: [LocalidadesService, LocalidadesRepository],
  exports: [LocalidadesService, LocalidadesRepository],
})
export class LocalidadesModule {}
