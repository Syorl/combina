import { Module } from '@nestjs/common';
import { MailModule } from '../../shared/mail/mail.module';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { EmailsService } from './service/emails.service';
import { AgrupadorMensagensEmailService } from './service/agrupador-mensagens-email.service';
import { EmailsResumoRepository } from './repository/emails-resumo.repository';
import { DevEmailsController } from './controller/dev-emails.controller';

@Module({
  imports: [MailModule, PrismaModule],
  controllers: [DevEmailsController],
  providers: [
    EmailsService,
    AgrupadorMensagensEmailService,
    EmailsResumoRepository,
  ],
  exports: [
    EmailsService,
    AgrupadorMensagensEmailService,
    EmailsResumoRepository,
  ],
})
export class EmailsModule {}
