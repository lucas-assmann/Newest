import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ReportStatus } from '@prisma/client';
import {
  newestFirst,
  pageArgs,
  Pagination,
  toPage,
} from 'src/common/pagination';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';

const author = { select: { id: true, name: true, avatar: true } } as const;

/** O que a tela de moderação precisa ver de cada denúncia. */
const reportInclude = {
  reporter: { select: { id: true, name: true } },
  post: {
    select: { id: true, title: true, content: true, images: true, author },
  },
  comment: { select: { id: true, content: true, postId: true, author } },
} as const;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Denuncia um post ou comentário de outra pessoa (uma vez por item). */
  async create(
    { postId, commentId, reason, details }: CreateReportDto,
    userId: string,
  ) {
    const target = postId
      ? await this.prisma.post.findUnique({
          where: { id: postId },
          select: { authorId: true },
        })
      : await this.prisma.comment.findUnique({
          where: { id: commentId },
          select: { authorId: true },
        });
    if (!target) {
      throw new NotFoundException(
        postId ? 'Post não encontrado' : 'Comentário não encontrado',
      );
    }
    if (target.authorId === userId) {
      throw new BadRequestException('Você não pode denunciar o que escreveu');
    }

    try {
      await this.prisma.report.create({
        data: {
          reporterId: userId,
          postId,
          commentId,
          reason,
          details: details || null,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Você já denunciou isto');
      }
      throw error;
    }
    return { message: 'Denúncia enviada. Obrigado por avisar.' };
  }

  /** Fila de moderação: denúncias em aberto, da mais nova para a mais antiga. */
  async listOpen(page: Pagination = {}) {
    const reports = await this.prisma.report.findMany({
      where: { status: ReportStatus.OPEN },
      orderBy: newestFirst,
      include: reportInclude,
      ...pageArgs(page),
    });
    return toPage(reports, page);
  }

  /** Descarta a denúncia: o conteúdo fica. */
  async dismiss(id: string) {
    const report = await this.findOpen(id);
    await this.prisma.report.update({
      where: { id: report.id },
      data: { status: ReportStatus.DISMISSED },
    });
    return { message: 'Denúncia descartada' };
  }

  /**
   * Apaga o conteúdo denunciado. Comentários, curtidas, notificações e as
   * outras denúncias dele somem junto (cascade). Se for um comentário curtido,
   * nada a ajustar: o contador mora no próprio comentário apagado.
   */
  async removeContent(id: string) {
    const report = await this.findOpen(id);
    if (report.postId) {
      await this.prisma.post.delete({ where: { id: report.postId } });
      return { message: 'Post apagado' };
    }
    await this.prisma.comment.delete({ where: { id: report.commentId! } });
    return { message: 'Comentário apagado' };
  }

  private async findOpen(id: string) {
    const report = await this.prisma.report.findUnique({
      where: { id },
      select: { id: true, status: true, postId: true, commentId: true },
    });
    if (!report || report.status !== ReportStatus.OPEN) {
      throw new NotFoundException('Denúncia não encontrada');
    }
    return report;
  }
}
