import { Module } from '@nestjs/common';
import { NotificationController } from './notification.controller';
import { NotificationEvents } from './notification-events';
import { NotificationService } from './notification.service';

@Module({
  controllers: [NotificationController],
  providers: [NotificationService, NotificationEvents],
  exports: [NotificationService],
})
export class NotificationModule {}
