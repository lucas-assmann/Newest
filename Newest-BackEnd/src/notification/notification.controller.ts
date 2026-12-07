import {
  Controller,
  Get,
  MessageEvent,
  Patch,
  Query,
  Sse,
} from '@nestjs/common';
import { interval, map, merge, Observable } from 'rxjs';
import type { AuthUser } from 'src/auth/current-user.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import { PaginationQueryDto } from 'src/common/pagination';
import { NotificationEvents } from './notification-events';
import { NotificationService } from './notification.service';

/** Sinal de vida: proxies (como o do Render) cortam conexões paradas. */
export const STREAM_PING_MS = 25_000;

@Controller('notification')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly events: NotificationEvents,
  ) {}

  /**
   * Tempo real (Server-Sent Events): manda "changed" quando as notificações
   * desta conta mudam; o front então busca a lista e o contador de novo.
   */
  @Sse('stream')
  stream(@CurrentUser() user: AuthUser): Observable<MessageEvent> {
    return merge(
      this.events
        .forUser(user.id)
        .pipe(map((): MessageEvent => ({ type: 'changed', data: {} }))),
      interval(STREAM_PING_MS).pipe(
        map((): MessageEvent => ({ type: 'ping', data: {} })),
      ),
    );
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() page: PaginationQueryDto) {
    return this.notificationService.findByUserId(user.id, page);
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: AuthUser) {
    return this.notificationService.getUnreadCount(user.id);
  }

  @Patch('mark-all-read')
  markAllAsRead(@CurrentUser() user: AuthUser) {
    return this.notificationService.markAllAsRead(user.id);
  }
}
