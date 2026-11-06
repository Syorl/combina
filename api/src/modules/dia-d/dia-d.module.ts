import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { ChatModule } from '../chat/chat.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { DiaDController } from './controller/dia-d.controller';
import { DiaDRepository } from './repository/dia-d.repository';
import { DiaDService } from './service/dia-d.service';

@Module({
  imports: [NotificacoesModule, ChatModule],
  controllers: [DiaDController],
  providers: [DiaDRepository, DiaDService, JwtAuthGuard],
  exports: [DiaDService, DiaDRepository],
})
export class DiaDModule {}
