import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { ConversasModule } from '../conversas/conversas.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { EmailsModule } from '../emails/emails.module';
import { ChatController } from './controller/chat.controller';
import { ChatGateway } from './gateway/chat.gateway';
import { ChatRepository } from './repository/chat.repository';
import { ChatService } from './service/chat.service';
import { PresencaService } from './service/presenca.service';
import { TicketsService } from './service/tickets.service';

@Module({
  imports: [NotificacoesModule, ConversasModule, EmailsModule],
  controllers: [ChatController],
  providers: [ChatService, ChatRepository, PresencaService, TicketsService, ChatGateway, JwtAuthGuard],
})
export class ChatModule {}
