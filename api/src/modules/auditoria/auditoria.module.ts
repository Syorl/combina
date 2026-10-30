import { Global, Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AuditoriaController } from './controller/auditoria.controller';
import { AuditoriaRepository } from './repository/auditoria.repository';
import { AuditoriaService } from './service/auditoria.service';

@Global()
@Module({
  controllers: [AuditoriaController],
  providers: [AuditoriaService, AuditoriaRepository, PerfisGuard, JwtAuthGuard],
  exports: [AuditoriaService],
})
export class AuditoriaModule {}
