import { Module } from '@nestjs/common';
import { DemoController } from './controller/demo.controller';
import { DemoService } from './service/demo.service';

@Module({
  controllers: [DemoController],
  providers: [DemoService],
  exports: [DemoService],
})
export class DemoModule {}
