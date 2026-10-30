import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { EquipeController } from './controller/equipe.controller';
import { EquipeRepository } from './repository/equipe.repository';
import { EquipeService } from './service/equipe.service';

@Module({
  imports: [NotificacoesModule],
  controllers: [EquipeController],
  providers: [EquipeService, EquipeRepository, PerfisGuard, JwtAuthGuard],
  exports: [EquipeService, EquipeRepository],
})
export class EquipeModule {}
