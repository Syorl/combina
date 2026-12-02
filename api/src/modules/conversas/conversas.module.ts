import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { AvaliacoesModule } from '../avaliacoes/avaliacoes.module';
import { ConversasController } from './controller/conversas.controller';
import { ConversasRepository } from './repository/conversas.repository';
import { ConversasService } from './service/conversas.service';

@Module({
  imports: [PrismaModule, AvaliacoesModule],
  controllers: [ConversasController],
  providers: [ConversasRepository, ConversasService],
  exports: [ConversasService, ConversasRepository],
})
export class ConversasModule {}
