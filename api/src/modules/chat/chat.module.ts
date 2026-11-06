import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { ConversasModule } from '../conversas/conversas.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { EmailsModule } from '../emails/emails.module';
import { ChatController } from './controller/chat.controller';
import { ChatUploadInterceptor } from './controller/chat-upload.interceptor';
import { ChatGateway } from './gateway/chat.gateway';
import { ChatRepository } from './repository/chat.repository';
import { ArmazenamentoAnexosService } from './service/armazenamento-anexos.service';
import { ChatService } from './service/chat.service';
import { PresencaService } from './service/presenca.service';
import { TicketsService } from './service/tickets.service';

@Module({
  imports: [NotificacoesModule, ConversasModule, EmailsModule],
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatRepository,
    ArmazenamentoAnexosService,
    ChatUploadInterceptor,
    PresencaService,
    TicketsService,
    ChatGateway,
    JwtAuthGuard,
  ],
  exports: [ChatService, ArmazenamentoAnexosService, ChatGateway],
})
export class ChatModule {}
