import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { MailModule } from '../../shared/mail/mail.module';
import { NotificacoesController } from './controller/notificacoes.controller';
import { NotificacoesRepository } from './repository/notificacoes.repository';
import { NotificacoesService } from './service/notificacoes.service';

@Module({
  imports: [MailModule],
  controllers: [NotificacoesController],
  providers: [NotificacoesService, NotificacoesRepository, JwtAuthGuard],
  exports: [NotificacoesService, NotificacoesRepository],
})
export class NotificacoesModule {}
