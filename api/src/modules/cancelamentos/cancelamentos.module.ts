import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PagamentosModule } from '../pagamentos/pagamentos.module';
import { CancelamentosController } from './controller/cancelamentos.controller';
import { CancelamentosService } from './service/cancelamentos.service';

@Module({
  imports: [PagamentosModule],
  controllers: [CancelamentosController],
  providers: [CancelamentosService, JwtAuthGuard],
  exports: [CancelamentosService],
})
export class CancelamentosModule {}
