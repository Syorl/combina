import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { AvaliacoesController } from './controller/avaliacoes.controller';
import { AvaliacoesRepository } from './repository/avaliacoes.repository';
import { AvaliacoesService } from './service/avaliacoes.service';

@Module({
  imports: [FornecedoresModule],
  controllers: [AvaliacoesController],
  providers: [AvaliacoesService, AvaliacoesRepository, JwtAuthGuard],
  exports: [AvaliacoesService, AvaliacoesRepository],
})
export class AvaliacoesModule {}
