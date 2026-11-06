import { Module } from '@nestjs/common';
import { AgoraSocketService } from './agora-socket.service';
import { AgoraGateway } from './agora.gateway';

@Module({
  providers: [AgoraSocketService, AgoraGateway],
  exports: [AgoraSocketService],
})
export class AgoraSocketModule {}
