import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from 'src/auth/auth.service';
import { sameEmail } from 'src/common/email.schema';
import { USERNAME_MESSAGE, USERNAME_PATTERN } from 'src/common/username';
import { ImageModerationService } from 'src/moderation/image-moderation.service';
import { AdminService } from 'src/reports/admin';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const AVATAR_RECUSADO = 'O avatar contém conteúdo não permitido';

@Injectable()
export class UserService {
  constructor(
    private prisma: PrismaService,
    private moderation: ImageModerationService,
    private auth: AuthService,
    private admin: AdminService,
  ) {}

  /**
   * Quem modera é definido pelo e-mail (ADMIN_EMAILS), e o e-mail não é
   * confirmado. Então ninguém pode cadastrar ou trocar para um e-mail de
   * moderação: só a conta que já tem esse e-mail continua com ele. A mesma
   * mensagem de "em uso" não revela quais e-mails são de moderação.
   */
  private assertNotAdminEmail(email: string, currentEmail?: string) {
    const keepsOwnEmail =
      currentEmail !== undefined &&
      currentEmail.toLowerCase() === email.toLowerCase();
    if (this.admin.isAdminEmail(email) && !keepsOwnEmail) {
      throw new ConflictException('Email já está em uso');
    }
  }

  async create(createUserDto: CreateUserDto) {
    const { name, email, bio, password, avatar } = createUserDto;

    this.assertNotAdminEmail(email);

    const emailExists = await this.prisma.user.findFirst({
      where: { email: sameEmail(email) },
    });

    if (emailExists) {
      throw new ConflictException('Email já está em uso');
    }

    const nameExists = await this.prisma.user.findUnique({ where: { name } });

    if (nameExists) {
      throw new ConflictException('Nome de usuário já está em uso');
    }

    if (avatar) {
      await this.moderation.assertSafe([avatar], AVATAR_RECUSADO);
    }

    const hashPassword = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: {
        name,
        email,
        bio,
        avatar,
        password: hashPassword,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        bio: true,
        createdAt: true,
      },
    });

    return user;
  }

  /** Dados do próprio usuário logado (inclui o email dele). */
  async findById(userId: string) {
    const totalPosts = await this.prisma.post.count({
      where: { authorId: userId },
    });
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        avatar: true,
        createdAt: true,
        bio: true,
        email: true,
      },
    });
    // Token válido de uma conta que não existe mais (ex.: foi apagada):
    // 401 faz o front sair da conta, em vez de mostrar um perfil vazio.
    if (!user) {
      throw new UnauthorizedException('Usuário não encontrado');
    }
    return { ...user, totalPosts };
  }

  async update(userId: string, updateUserDto: UpdateUserDto) {
    if (updateUserDto.email) {
      const emailExists = await this.prisma.user.findFirst({
        where: {
          email: sameEmail(updateUserDto.email),
          NOT: { id: userId },
        },
      });

      if (emailExists) {
        throw new ConflictException('Email já está em uso');
      }

      if (this.admin.isAdminEmail(updateUserDto.email)) {
        const own = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { email: true },
        });
        this.assertNotAdminEmail(updateUserDto.email, own?.email);
      }
    }

    const current =
      updateUserDto.name || updateUserDto.avatar
        ? await this.prisma.user.findUnique({
            where: { id: userId },
            select: { name: true, avatar: true },
          })
        : null;

    // A regra de caracteres vale para nome novo. Contas antigas com espaço
    // no nome continuam podendo salvar o perfil sem trocar o nome.
    if (
      updateUserDto.name &&
      updateUserDto.name !== current?.name &&
      !USERNAME_PATTERN.test(updateUserDto.name)
    ) {
      throw new BadRequestException(USERNAME_MESSAGE);
    }

    if (updateUserDto.name) {
      const nameExists = await this.prisma.user.findFirst({
        where: {
          name: updateUserDto.name,
          NOT: { id: userId },
        },
      });

      if (nameExists) {
        throw new ConflictException('Nome de usuário já está em uso');
      }
    }

    // Só verifica o avatar se ele mudou (cada verificação gasta cota).
    if (updateUserDto.avatar) {
      if (current?.avatar !== updateUserDto.avatar) {
        await this.moderation.assertSafe(
          [updateUserDto.avatar],
          AVATAR_RECUSADO,
        );
      }
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: updateUserDto,
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        avatar: true,
        createdAt: true,
      },
    });
  }

  async changePassword(
    userId: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      // 400, e não 401: um 401 faria o front deslogar o usuário.
      throw new BadRequestException('Senha atual incorreta');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { password: await bcrypt.hash(newPassword, 10) },
      select: { id: true, password: true },
    });

    // Os tokens antigos (outros aparelhos, token roubado) deixam de valer;
    // quem trocou recebe um novo para continuar logado.
    return {
      message: 'Senha alterada com sucesso',
      accessToken: this.auth.issueToken(updated),
    };
  }

  /** Busca pública: só pelo nome, sem expor email. */
  async searchUsers(query: string) {
    const results = await this.prisma.user.findMany({
      where: {
        name: {
          contains: query,
          mode: 'insensitive',
        },
      },
      take: 10,
      select: {
        id: true,
        name: true,
        avatar: true,
        bio: true,
        _count: {
          select: {
            posts: true,
          },
        },
      },
    });

    return results.map((result) => ({
      id: result.id,
      name: result.name,
      avatar: result.avatar,
      bio: result.bio,
      totalPosts: result._count.posts,
    }));
  }

  /** Perfil público de outro usuário: sem email. */
  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        avatar: true,
        bio: true,
        createdAt: true,
        _count: {
          select: {
            posts: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    return {
      ...user,
      totalPosts: user._count.posts,
    };
  }

  async remove(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    if (!(await bcrypt.compare(password, user.password))) {
      // 400, e não 401: um 401 faria o front deslogar o usuário.
      throw new BadRequestException('Senha incorreta');
    }

    // As curtidas somem junto com a conta (cascade), mas o contador fica no
    // post: desconta antes, na mesma transação, nos posts de outras pessoas
    // (os da própria conta também são apagados).
    await this.prisma.$transaction(async (tx) => {
      const likes = await tx.like.findMany({
        where: { userId, post: { authorId: { not: userId } } },
        select: { postId: true },
      });
      if (likes.length > 0) {
        await tx.post.updateMany({
          where: { id: { in: likes.map((like) => like.postId) } },
          data: { likesCount: { decrement: 1 } },
        });
      }
      // O mesmo para as curtidas em comentários de outras pessoas.
      const commentLikes = await tx.commentLike.findMany({
        where: { userId, comment: { authorId: { not: userId } } },
        select: { commentId: true },
      });
      if (commentLikes.length > 0) {
        await tx.comment.updateMany({
          where: { id: { in: commentLikes.map((like) => like.commentId) } },
          data: { likesCount: { decrement: 1 } },
        });
      }
      await tx.user.delete({ where: { id: userId } });
    });
    return { message: 'Conta removida' };
  }
}
