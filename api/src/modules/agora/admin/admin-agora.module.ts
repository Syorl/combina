import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../../auditoria/auditoria.module';
import { AgoraSocketModule } from '../socket/agora-socket.module';
import { AdminAgoraController } from './controller/admin-agora.controller';
import { AdminAgoraRepository } from './repository/admin-agora.repository';
import { AdminAgoraService } from './service/admin-agora.service';

@Module({
  imports: [AuditoriaModule, AgoraSocketModule],
  controllers: [AdminAgoraController],
  providers: [AdminAgoraRepository, AdminAgoraService],
  exports: [AdminAgoraService, AdminAgoraRepository],
})
export class AdminAgoraModule {}
