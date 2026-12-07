import { Module } from '@nestjs/common';
import { ModerationModule } from 'src/moderation/moderation.module';
import { NotificationModule } from 'src/notification/notification.module';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';

@Module({
  imports: [NotificationModule, ModerationModule],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
