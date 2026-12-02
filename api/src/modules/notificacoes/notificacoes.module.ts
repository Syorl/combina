import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { MailModule } from '../../shared/mail/mail.module';
import { EmailsModule } from '../emails/emails.module';
import { NotificacoesController } from './controller/notificacoes.controller';
import { InscricoesPushRepository } from './repository/inscricoes-push.repository';
import { NotificacoesRepository } from './repository/notificacoes.repository';
import { LembretesCronService } from './service/lembretes-cron.service';
import { NaoPerturbeService } from './service/nao-perturbe.service';
import { NotificacoesService } from './service/notificacoes.service';
import { PushService } from './service/push.service';

@Module({
  imports: [MailModule, EmailsModule],
  controllers: [NotificacoesController],
  providers: [
    NotificacoesService,
    NotificacoesRepository,
    PushService,
    InscricoesPushRepository,
    LembretesCronService,
    NaoPerturbeService,
    JwtAuthGuard,
  ],
  exports: [
    NotificacoesService,
    NotificacoesRepository,
    PushService,
    InscricoesPushRepository,
    LembretesCronService,
    NaoPerturbeService,
  ],
})
export class NotificacoesModule {}
