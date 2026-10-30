import { Module } from '@nestjs/common';
import { EventosModule } from '../eventos/eventos.module';
import { AgendaController } from './controller/agenda.controller';
import { AgendaRepository } from './repository/agenda.repository';
import { AgendaService } from './service/agenda.service';

@Module({
  imports: [EventosModule],
  controllers: [AgendaController],
  providers: [AgendaService, AgendaRepository],
  exports: [AgendaService, AgendaRepository],
})
export class AgendaModule {}
