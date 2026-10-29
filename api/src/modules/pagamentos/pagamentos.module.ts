import { Module } from '@nestjs/common';
import { PagamentosRepository } from './repository/pagamentos.repository';
import { PagamentosService } from './service/pagamentos.service';

@Module({
  providers: [PagamentosService, PagamentosRepository],
  exports: [PagamentosService, PagamentosRepository],
})
export class PagamentosModule {}
