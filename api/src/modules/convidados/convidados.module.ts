import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { ChatModule } from '../chat/chat.module';
import { EmailsModule } from '../emails/emails.module';
import { EventosModule } from '../eventos/eventos.module';
import { ConvidadosController } from './controller/convidados.controller';
import { ConvitePublicoController } from './controller/convite-publico.controller';
import { ConvidadosRepository } from './repository/convidados.repository';
import { ConvidadosService } from './service/convidados.service';

@Module({
  imports: [EventosModule, EmailsModule, ChatModule],
  controllers: [ConvidadosController, ConvitePublicoController],
  providers: [ConvidadosService, ConvidadosRepository, PerfisGuard, JwtAuthGuard],
  exports: [ConvidadosRepository],
})
export class ConvidadosModule {}
