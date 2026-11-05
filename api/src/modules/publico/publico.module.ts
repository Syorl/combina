import { Module } from '@nestjs/common';
import { PublicoController } from './controller/publico.controller';
import { PublicoService } from './service/publico.service';

@Module({
  controllers: [PublicoController],
  providers: [PublicoService],
  exports: [PublicoService],
})
export class PublicoModule {}
