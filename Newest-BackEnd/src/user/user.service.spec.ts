import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from 'src/auth/auth.service';
import { ImageModerationService } from 'src/moderation/image-moderation.service';
import { AdminService } from 'src/reports/admin';
import { createPrismaMock, PrismaMock } from 'src/test-utils/prisma-mock';
import { UserService } from './user.service';

const authMock = () =>
  ({
    issueToken: jest.fn().mockReturnValue('token-novo'),
  }) as unknown as AuthService;

/** Moderação: só admin@newest.test. */
const adminMock = () =>
  ({
    isAdminEmail: (email: string) =>
      email.toLowerCase() === 'admin@newest.test',
  }) as unknown as AdminService;

describe('UserService', () => {
  let prisma: PrismaMock;
  let service: UserService;
  let moderation: { assertSafe: jest.Mock };

  beforeEach(() => {
    prisma = createPrismaMock();
    moderation = { assertSafe: jest.fn().mockResolvedValue(undefined) };
    service = new UserService(
      prisma,
      moderation as unknown as ImageModerationService,
      authMock(),
      adminMock(),
    );
  });

  describe('dados públicos', () => {
    it('não tem mais o findAll (vazava o hash da senha de todos)', () => {
      expect((service as any).findAll).toBeUndefined();
    });

    it('findOne não devolve email nem senha', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: '1',
        name: 'ana',
        _count: { posts: 2 },
      } as any);

      await service.findOne('1');

      const select = prisma.user.findUnique.mock.calls[0][0].select!;
      expect(select).not.toHaveProperty('email');
      expect(select).not.toHaveProperty('password');
    });

    it('searchUsers busca só pelo nome e não devolve email nem senha', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      await service.searchUsers('ana');

      const args = prisma.user.findMany.mock.calls[0][0]!;
      expect(JSON.stringify(args.where)).not.toContain('email');
      expect(args.select).not.toHaveProperty('email');
      expect(args.select).not.toHaveProperty('password');
    });
  });

  describe('conflitos de cadastro', () => {
    it('create com email em uso lança ConflictException (409, não 401)', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'x' } as any);

      await expect(
        service.create({ name: 'ana', email: 'a@a.com', password: '123456' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('update com nome em uso lança ConflictException', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'outro' } as any);

      await expect(service.update('1', { name: 'ana' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('e-mail de moderação (ADMIN_EMAILS)', () => {
    it('cadastro com e-mail de moderação → 409 e não cria a conta', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          name: 'ana',
          email: 'Admin@Newest.test',
          password: '123456',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('trocar o próprio e-mail para um de moderação → 409 e não grava', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue({ email: 'ana@a.com' } as any);

      await expect(
        service.update('1', { email: 'admin@newest.test' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('quem já modera salva o perfil mantendo o próprio e-mail', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue({
        email: 'admin@newest.test',
      } as any);
      prisma.user.update.mockResolvedValue({ id: '1' } as any);

      await service.update('1', { email: 'ADMIN@newest.test', bio: 'oi' });

      expect(prisma.user.update).toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    it('recusa quando a senha atual está errada', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: '1',
        password: await bcrypt.hash('certa', 4),
      } as any);

      await expect(
        service.changePassword('1', {
          currentPassword: 'errada',
          newPassword: 'nova123',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('troca a senha guardando o hash da nova', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: '1',
        password: await bcrypt.hash('certa', 4),
      } as any);

      prisma.user.update.mockResolvedValue({ id: '1', password: 'h' } as any);
      const res = await service.changePassword('1', {
        currentPassword: 'certa',
        newPassword: 'nova123',
      });
      // Token novo (com a marca da senha nova): os antigos deixam de valer.
      expect(res).toEqual({
        message: 'Senha alterada com sucesso',
        accessToken: 'token-novo',
      });

      const data = prisma.user.update.mock.calls[0][0].data as {
        password: string;
      };
      expect(data.password).not.toBe('nova123');
      expect(await bcrypt.compare('nova123', data.password)).toBe(true);
    });
  });
});

describe('UserService (cobertura)', () => {
  let prisma: PrismaMock;
  let service: UserService;
  let moderation: { assertSafe: jest.Mock };

  beforeEach(() => {
    prisma = createPrismaMock();
    moderation = { assertSafe: jest.fn().mockResolvedValue(undefined) };
    service = new UserService(
      prisma,
      moderation as unknown as ImageModerationService,
      authMock(),
      adminMock(),
    );
  });

  it('create com nome em uso → 409', async () => {
    prisma.user.findFirst.mockResolvedValueOnce(null); // email livre
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'x' } as any); // nome em uso
    await expect(
      service.create({ name: 'ana', email: 'a@a.com', password: '123456' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('create guarda o hash da senha, nunca a senha', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: '1' } as any);

    await service.create({ name: 'ana', email: 'a@a.com', password: '123456' });

    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.password).not.toBe('123456');
    expect(await bcrypt.compare('123456', data.password)).toBe(true);
    expect(prisma.user.create.mock.calls[0][0].select).not.toHaveProperty(
      'password',
    );
  });

  it('findById junta o total de posts', async () => {
    prisma.post.count.mockResolvedValue(3);
    prisma.user.findUnique.mockResolvedValue({ id: '1', name: 'ana' } as any);
    await expect(service.findById('1')).resolves.toMatchObject({
      id: '1',
      totalPosts: 3,
    });
  });

  it('findById de conta que não existe mais → 401 (front sai da conta)', async () => {
    prisma.post.count.mockResolvedValue(0);
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.findById('sumiu')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('update com email em uso por outra pessoa → 409', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'outro' } as any);
    await expect(
      service.update('1', { email: 'b@b.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.findFirst.mock.calls[0][0]!.where).toEqual({
      email: { equals: 'b@b.com', mode: 'insensitive' },
      NOT: { id: '1' },
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('update sem conflito grava e não devolve a senha', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.update.mockResolvedValue({ id: '1' } as any);

    await service.update('1', { name: 'nova', bio: 'oi' });

    const args = prisma.user.update.mock.calls[0][0];
    expect(args.where).toEqual({ id: '1' });
    expect(args.data).toEqual({ name: 'nova', bio: 'oi' });
    expect(args.select).not.toHaveProperty('password');
  });

  it('changePassword de usuário inexistente → 404', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.changePassword('x', { currentPassword: 'a', newPassword: 'b' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('findOne de usuário inexistente → 404', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('searchUsers devolve o total de posts e limita a 10', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: '1', name: 'ana', avatar: null, bio: null, _count: { posts: 4 } },
    ] as any);
    await expect(service.searchUsers('an')).resolves.toEqual([
      { id: '1', name: 'ana', avatar: null, bio: null, totalPosts: 4 },
    ]);
    expect(prisma.user.findMany.mock.calls[0][0]!.take).toBe(10);
  });

  it('remove com a senha certa apaga só a própria conta', async () => {
    prisma.$transaction.mockImplementation((fn: any) => fn(prisma));
    prisma.like.findMany.mockResolvedValue([]);
    prisma.commentLike.findMany.mockResolvedValue([]);
    prisma.user.findUnique.mockResolvedValue({
      password: await bcrypt.hash('certa', 4),
    } as any);
    await expect(service.remove('1', 'certa')).resolves.toEqual({
      message: 'Conta removida',
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: '1' } });
    expect(prisma.post.updateMany).not.toHaveBeenCalled();
  });

  it('remove desconta as curtidas da conta nos posts de outras pessoas', async () => {
    prisma.$transaction.mockImplementation((fn: any) => fn(prisma));
    prisma.like.findMany.mockResolvedValue([
      { postId: 'p1' },
      { postId: 'p2' },
    ] as any);
    prisma.commentLike.findMany.mockResolvedValue([]);
    prisma.user.findUnique.mockResolvedValue({
      password: await bcrypt.hash('certa', 4),
    } as any);

    await service.remove('1', 'certa');

    expect(prisma.like.findMany.mock.calls[0][0]!.where).toEqual({
      userId: '1',
      post: { authorId: { not: '1' } },
    });
    expect(prisma.post.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['p1', 'p2'] } },
      data: { likesCount: { decrement: 1 } },
    });
    // Desconta antes de apagar (depois, as curtidas já teriam sumido).
    expect(prisma.post.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.user.delete.mock.invocationCallOrder[0],
    );
  });

  it('remove desconta as curtidas da conta em comentários de outras pessoas', async () => {
    prisma.$transaction.mockImplementation((fn: any) => fn(prisma));
    prisma.like.findMany.mockResolvedValue([]);
    prisma.commentLike.findMany.mockResolvedValue([{ commentId: 'c1' }] as any);
    prisma.user.findUnique.mockResolvedValue({
      password: await bcrypt.hash('certa', 4),
    } as any);

    await service.remove('1', 'certa');

    expect(prisma.commentLike.findMany.mock.calls[0][0]!.where).toEqual({
      userId: '1',
      comment: { authorId: { not: '1' } },
    });
    expect(prisma.comment.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['c1'] } },
      data: { likesCount: { decrement: 1 } },
    });
  });

  it('remove com a senha errada → 400 (não 401) e não apaga', async () => {
    prisma.user.findUnique.mockResolvedValue({
      password: await bcrypt.hash('certa', 4),
    } as any);
    await expect(service.remove('1', 'errada')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });
});

describe('UserService (moderação do avatar)', () => {
  let prisma: PrismaMock;
  let service: UserService;
  let moderation: { assertSafe: jest.Mock };
  const avatar = 'https://res.cloudinary.com/demo/image/upload/v1/eu.jpg';
  const novo = { name: 'ana', email: 'a@a.com', password: '123456' };

  beforeEach(() => {
    prisma = createPrismaMock();
    moderation = { assertSafe: jest.fn().mockResolvedValue(undefined) };
    service = new UserService(
      prisma,
      moderation as unknown as ImageModerationService,
      authMock(),
      adminMock(),
    );
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.findFirst.mockResolvedValue(null);
  });

  it('cadastro com avatar passa pela moderação antes de criar', async () => {
    prisma.user.create.mockResolvedValue({ id: '1' } as any);
    await service.create({ ...novo, avatar });
    expect(moderation.assertSafe).toHaveBeenCalledWith(
      [avatar],
      'O avatar contém conteúdo não permitido',
    );
  });

  it('cadastro com avatar impróprio não cria a conta', async () => {
    moderation.assertSafe.mockRejectedValue(new BadRequestException('x'));
    await expect(service.create({ ...novo, avatar })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('cadastro sem avatar não chama a moderação', async () => {
    prisma.user.create.mockResolvedValue({ id: '1' } as any);
    await service.create(novo);
    expect(moderation.assertSafe).not.toHaveBeenCalled();
  });

  it('trocar o avatar passa pela moderação; impróprio não grava', async () => {
    prisma.user.findUnique.mockResolvedValue({ avatar: 'antigo' } as any);
    moderation.assertSafe.mockRejectedValue(new BadRequestException('x'));
    await expect(service.update('1', { avatar })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('mandar o mesmo avatar de novo não gasta verificação', async () => {
    prisma.user.findUnique.mockResolvedValue({ avatar } as any);
    prisma.user.update.mockResolvedValue({ id: '1' } as any);
    await service.update('1', { avatar, bio: 'oi' });
    expect(moderation.assertSafe).not.toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalled();
  });

  it('editar só a bio não chama a moderação', async () => {
    prisma.user.update.mockResolvedValue({ id: '1' } as any);
    await service.update('1', { bio: 'oi' });
    expect(moderation.assertSafe).not.toHaveBeenCalled();
  });
});
