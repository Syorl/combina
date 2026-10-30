import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { NotificacoesController } from './controller/notificacoes.controller';
import { NotificacoesRepository } from './repository/notificacoes.repository';
import { NotificacoesService } from './service/notificacoes.service';

@Module({
  controllers: [NotificacoesController],
  providers: [NotificacoesService, NotificacoesRepository, JwtAuthGuard],
  exports: [NotificacoesService, NotificacoesRepository],
})
export class NotificacoesModule {}
