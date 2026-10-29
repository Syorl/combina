import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { ContratacoesController } from './controller/contratacoes.controller';
import { ContratacoesRepository } from './repository/contratacoes.repository';
import { ContratacoesService } from './service/contratacoes.service';

@Module({
  imports: [FornecedoresModule],
  controllers: [ContratacoesController],
  providers: [ContratacoesService, ContratacoesRepository, JwtAuthGuard],
  exports: [ContratacoesService, ContratacoesRepository],
})
export class ContratacoesModule {}
