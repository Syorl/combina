import { Module } from '@nestjs/common';
import { EventosModule } from '../eventos/eventos.module';
import { OrcamentoController } from './controller/orcamento.controller';
import { OrcamentoRepository } from './repository/orcamento.repository';
import { OrcamentoService } from './service/orcamento.service';

@Module({
  imports: [EventosModule],
  controllers: [OrcamentoController],
  providers: [OrcamentoService, OrcamentoRepository],
  exports: [OrcamentoService, OrcamentoRepository],
})
export class OrcamentoModule {}
