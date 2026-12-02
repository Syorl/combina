import { Module } from '@nestjs/common';
import { RecomendacoesController } from './controller/recomendacoes.controller';
import { RecomendacoesRepository } from './repository/recomendacoes.repository';
import { RecomendacoesService } from './service/recomendacoes.service';

@Module({
  controllers: [RecomendacoesController],
  providers: [RecomendacoesRepository, RecomendacoesService],
  exports: [RecomendacoesService, RecomendacoesRepository],
})
export class RecomendacoesModule {}
