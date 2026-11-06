import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { BuscaController } from './controller/busca.controller';
import { BuscaRepository } from './repository/busca.repository';
import { BuscaService } from './service/busca.service';

@Module({
  imports: [PrismaModule],
  controllers: [BuscaController],
  providers: [BuscaRepository, BuscaService],
})
export class BuscaModule {}
