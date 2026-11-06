import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { CuponsAdminController, CuponsClienteController, CuponsFornecedorController, FidelidadeController } from './controller/cupons.controller';
import { CuponsRepository } from './repository/cupons.repository';
import { BeneficiosPedidoService } from './service/beneficios-pedido';
import { CuponsService } from './service/cupons.service';
import { FidelidadeService } from './service/fidelidade.service';

@Module({
  imports: [PrismaModule, AuditoriaModule],
  controllers: [CuponsFornecedorController, CuponsClienteController, CuponsAdminController, FidelidadeController],
  providers: [CuponsRepository, CuponsService, FidelidadeService, BeneficiosPedidoService],
  // `consumir` (cupom) e `resgatar` (fidelidade) são chamados dentro das transações de aceite de proposta e de pedido do Agora.
  exports: [CuponsService, FidelidadeService, BeneficiosPedidoService],
})
export class CuponsModule {}
