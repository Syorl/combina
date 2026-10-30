import { Module } from '@nestjs/common';
import { DenunciasController } from './controller/denuncias.controller';
import { DenunciasRepository } from './repository/denuncias.repository';
import { DenunciasService } from './service/denuncias.service';

@Module({
  controllers: [DenunciasController],
  providers: [DenunciasService, DenunciasRepository],
  exports: [DenunciasService, DenunciasRepository],
})
export class DenunciasModule {}
