import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { ContaController } from './controller/conta.controller';
import { ContaService } from './service/conta.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [ContaController],
  providers: [ContaService, JwtAuthGuard],
  exports: [ContaService],
})
export class ContaModule {}
