import { NotificationType } from '@prisma/client';
import { Injectable } from '@nestjs/common';
import {
  newestFirst,
  pageArgs,
  Pagination,
  toPage,
} from 'src/common/pagination';
import { MENTION_PATTERN } from 'src/common/username';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationEvents } from './notification-events';

/** Nomes citados com @ no texto (letras com acento incluídas), sem repetir. */
export function extractMentions(content: string): string[] {
  const names = [...content.matchAll(MENTION_PATTERN)].map((m) => m[1]);
  return [...new Set(names)];
}

@Injectable()
export class NotificationService {
  constructor(
    private prisma: PrismaService,
    // Padrão só para os testes que montam o service à mão; no app vem do Nest.
    private events: NotificationEvents = new NotificationEvents(),
  ) {}

  /** Avisa em tempo real que as notificações dessas contas mudaram. */
  changed(...userIds: string[]) {
    this.events.changed(...userIds);
  }

  /**
   * Avisa quem foi mencionado num post ou comentário (antes duplicado nos dois).
   * Na edição, passe o texto antigo: só quem foi mencionado agora é avisado.
   */
  async notifyMentions(
    content: string,
    actorId: string,
    postId: string,
    previousContent?: string,
  ) {
    const before = new Set(extractMentions(previousContent ?? ''));
    const names = extractMentions(content).filter((name) => !before.has(name));
    if (names.length === 0) return;

    const mentioned = await this.prisma.user.findMany({
      where: { name: { in: names }, NOT: { id: actorId } },
      select: { id: true },
    });
    if (mentioned.length === 0) return;

    await this.prisma.notification.createMany({
      data: mentioned.map((user) => ({
        userId: user.id,
        actorId,
        type: NotificationType.MENTION,
        postId,
      })),
    });
    this.changed(...mentioned.map((user) => user.id));
  }

  async findByUserId(userId: string, page: Pagination = {}) {
    const notifications = await this.prisma.notification.findMany({
      where: {
        userId,
        NOT: { actorId: userId },
      },
      orderBy: newestFirst,
      ...pageArgs(page),
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        post: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });
    return toPage(notifications, page);
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    // Outras abas/aparelhos da mesma conta zeram o contador também.
    this.changed(userId);
    return result;
  }

  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({
      where: { userId, read: false, NOT: { actorId: userId } },
    });
  }
}
