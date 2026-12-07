import { NotificationType, Prisma } from '@prisma/client';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  newestFirst,
  pageArgs,
  Pagination,
  toPage,
} from 'src/common/pagination';
import { NotificationService } from 'src/notification/notification.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

/** Autor e se quem está vendo já curtiu (as curtidas dessa pessoa, 0 ou 1). */
const commentInclude = (currentUserId: string) =>
  ({
    author: { select: { id: true, name: true, avatar: true } },
    likes: { where: { userId: currentUserId }, select: { id: true } },
  }) as const;

/** Troca a lista `likes` (0 ou 1 item) por `isLiked`; `likesCount` já vem do banco. */
function toCommentDto<T extends { likes: { id: string }[] }>(comment: T) {
  const { likes, ...rest } = comment;
  return { ...rest, isLiked: likes.length > 0 };
}

@Injectable()
export class CommentService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) {}

  async create({ content, postId }: CreateCommentDto, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true },
    });
    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    const comment = await this.prisma.comment.create({
      data: { content, postId, authorId: userId },
      include: commentInclude(userId),
    });

    if (post.authorId !== userId) {
      await this.prisma.notification.create({
        data: {
          userId: post.authorId,
          actorId: userId,
          type: NotificationType.COMMENT,
          postId,
        },
      });
      this.notifications.changed(post.authorId);
    }

    await this.notifications.notifyMentions(content, userId, postId);

    return toCommentDto(comment);
  }

  async findByPostId(
    postId: string,
    currentUserId: string,
    page: Pagination = {},
  ) {
    const comments = await this.prisma.comment.findMany({
      where: { postId },
      orderBy: newestFirst,
      include: commentInclude(currentUserId),
      ...pageArgs(page),
    });
    return toPage(comments.map(toCommentDto), page);
  }

  async findOne(id: string, currentUserId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      include: commentInclude(currentUserId),
    });
    if (!comment) {
      throw new NotFoundException('Comentário não encontrado');
    }
    return toCommentDto(comment);
  }

  /** Só o autor edita; marca editedAt e avisa só as menções novas. */
  async update(id: string, { content }: UpdateCommentDto, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      select: { authorId: true, content: true, postId: true },
    });
    if (!comment) {
      throw new NotFoundException('Comentário não encontrado');
    }
    if (comment.authorId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para editar este comentário',
      );
    }

    const updated = await this.prisma.comment.update({
      where: { id },
      data: { content, editedAt: new Date() },
      include: commentInclude(userId),
    });

    await this.notifications.notifyMentions(
      content,
      userId,
      comment.postId,
      comment.content,
    );

    return toCommentDto(updated);
  }

  async remove(id: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      select: { authorId: true },
    });

    if (!comment) {
      throw new NotFoundException('Comentário não encontrado');
    }

    if (comment.authorId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para deletar este comentário',
      );
    }

    return this.prisma.comment.delete({ where: { id } });
  }

  /**
   * Curte ou descurte um comentário (como o like de post): curtida, contador
   * e notificação do autor mudam juntos, numa transação.
   */
  async toggleLike(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, authorId: true, postId: true },
    });
    if (!comment) {
      throw new NotFoundException('Comentário não encontrado');
    }

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.commentLike.findUnique({
          where: { userId_commentId: { userId, commentId } },
          select: { id: true },
        });

        if (existing) {
          await tx.commentLike.delete({ where: { id: existing.id } });
          await tx.notification.deleteMany({
            where: {
              actorId: userId,
              commentId,
              type: NotificationType.COMMENT_LIKE,
            },
          });
          const updated = await tx.comment.update({
            where: { id: commentId },
            data: { likesCount: { decrement: 1 } },
            select: { likesCount: true },
          });
          return { commentId, isLiked: false, likesCount: updated.likesCount };
        }

        await tx.commentLike.create({ data: { userId, commentId } });
        const updated = await tx.comment.update({
          where: { id: commentId },
          data: { likesCount: { increment: 1 } },
          select: { likesCount: true },
        });
        if (comment.authorId !== userId) {
          await tx.notification.create({
            data: {
              userId: comment.authorId,
              actorId: userId,
              type: NotificationType.COMMENT_LIKE,
              postId: comment.postId,
              commentId,
            },
          });
        }
        return { commentId, isLiked: true, likesCount: updated.likesCount };
      });
      if (comment.authorId !== userId) {
        this.notifications.changed(comment.authorId);
      }
      return result;
    } catch (error) {
      // Clique duplo: outra requisição já criou (P2002) ou apagou (P2025) a curtida.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2025'].includes(error.code)
      ) {
        return this.likeState(commentId, userId);
      }
      throw error;
    }
  }

  /** Estado atual da curtida (usado depois de um clique duplo). */
  private async likeState(commentId: string, userId: string) {
    const [like, comment] = await Promise.all([
      this.prisma.commentLike.findUnique({
        where: { userId_commentId: { userId, commentId } },
        select: { id: true },
      }),
      this.prisma.comment.findUniqueOrThrow({
        where: { id: commentId },
        select: { likesCount: true },
      }),
    ]);
    return { commentId, isLiked: !!like, likesCount: comment.likesCount };
  }
}
