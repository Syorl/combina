import { Module } from '@nestjs/common';
import { EventosModule } from '../eventos/eventos.module';
import { TarefasController } from './controller/tarefas.controller';
import { TarefasRepository } from './repository/tarefas.repository';
import { TarefasService } from './service/tarefas.service';

@Module({
  imports: [EventosModule],
  controllers: [TarefasController],
  providers: [TarefasService, TarefasRepository],
  exports: [TarefasService, TarefasRepository],
})
export class TarefasModule {}
