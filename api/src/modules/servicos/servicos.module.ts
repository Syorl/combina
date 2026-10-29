import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { ServicosController } from './controller/servicos.controller';
import { ServicosRepository } from './repository/servicos.repository';
import { ServicosService } from './service/servicos.service';

@Module({
  imports: [FornecedoresModule],
  controllers: [ServicosController],
  providers: [ServicosService, ServicosRepository, PerfisGuard, JwtAuthGuard],
  exports: [ServicosService, ServicosRepository],
})
export class ServicosModule {}
