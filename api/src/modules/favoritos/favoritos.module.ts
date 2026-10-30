import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { FavoritosController } from './controller/favoritos.controller';
import { FavoritosRepository } from './repository/favoritos.repository';
import { FavoritosService } from './service/favoritos.service';

@Module({
  imports: [PrismaModule],
  controllers: [FavoritosController],
  providers: [FavoritosRepository, FavoritosService],
  exports: [FavoritosService, FavoritosRepository],
})
export class FavoritosModule {}
