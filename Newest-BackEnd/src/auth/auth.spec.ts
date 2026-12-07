import { ExecutionContext } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { Reflector } from '@nestjs/core';
import { getCurrentUser } from './current-user.decorator';
import { LoginSchema } from './dto/login.dto';
import { JwtAuthGuard } from './jwt/jwt-auth.guard';
import { JwtStrategy } from './jwt/jwt.strategy';
import { passwordStamp } from './jwt/password-stamp';
import { createPrismaMock } from 'src/test-utils/prisma-mock';
import { UnauthorizedException } from '@nestjs/common';
import { IS_PUBLIC_KEY } from './public.decorator';

function httpContext(request: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('autenticação', () => {
  it('@CurrentUser() devolve o usuário que o JWT colocou na requisição', () => {
    expect(
      getCurrentUser(undefined, httpContext({ user: { id: 'u1' } })),
    ).toEqual({
      id: 'u1',
    });
  });

  describe('JwtStrategy.validate (conta e marca da senha)', () => {
    const prisma = createPrismaMock();
    const strategy = new JwtStrategy({ getOrThrow: () => 's' } as any, prisma);

    it('token com a marca da senha atual → devolve o id', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ password: 'hash' } as any);
      await expect(
        strategy.validate({ sub: 'uuid-1', pwd: passwordStamp('hash') }),
      ).resolves.toEqual({ id: 'uuid-1' });
    });

    it('senha trocada depois do login → 401', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ password: 'novo' } as any);
      await expect(
        strategy.validate({ sub: 'uuid-1', pwd: passwordStamp('antigo') }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('conta apagada → 401', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        strategy.validate({ sub: 'uuid-1', pwd: passwordStamp('hash') }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('token antigo, sem marca → 401 (todos entram de novo uma vez)', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ password: 'hash' } as any);
      await expect(
        strategy.validate({ sub: 'uuid-1' } as any),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('a marca não é a senha nem o hash', () => {
      const stamp = passwordStamp('$2a$10$hashqualquer');
      expect(stamp).toHaveLength(16);
      expect('$2a$10$hashqualquer').not.toContain(stamp);
    });
  });

  it('o guard libera rotas marcadas com @Public() sem olhar o token', () => {
    const reflector = new Reflector();
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key) => key === IS_PUBLIC_KEY);

    const guard = new JwtAuthGuard(reflector);
    expect(guard.canActivate(httpContext({ headers: {} }))).toBe(true);
  });

  describe('LoginSchema', () => {
    it('exige email válido e senha', () => {
      expect(
        LoginSchema.safeParse({ email: 'a@a.com', password: 'x' }).success,
      ).toBe(true);
      expect(LoginSchema.safeParse({ email: 'a', password: 'x' }).success).toBe(
        false,
      );
      expect(LoginSchema.safeParse({ email: 'a@a.com' }).success).toBe(false);
    });
  });
});

describe('AuthService.login', () => {
  it('acha a conta sem diferenciar maiúsculas (contas antigas com "Ana@...")', async () => {
    const prisma = createPrismaMock();
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'u1',
        email: 'Ana@x.com',
        password: await bcrypt.hash('senha123', 4),
      },
    ] as any);
    const service = new AuthService(prisma, { sign: () => 'tk' } as any);

    await expect(
      service.login({ email: 'ana@x.com', password: 'senha123' }),
    ).resolves.toEqual({ accessToken: 'tk' });
    expect(prisma.user.findMany.mock.calls[0][0]!.where).toEqual({
      email: { equals: 'ana@x.com', mode: 'insensitive' },
    });
  });

  it('com duas contas que só diferem em maiúsculas, cada uma entra com a própria senha', async () => {
    const prisma = createPrismaMock();
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'maiuscula',
        email: 'Ana@x.com',
        password: await bcrypt.hash('senhaA', 4),
      },
      {
        id: 'minuscula',
        email: 'ana@x.com',
        password: await bcrypt.hash('senhaB', 4),
      },
    ] as any);
    const sign = jest.fn((payload: { sub: string }) => payload.sub);
    const service = new AuthService(prisma, { sign } as any);

    await expect(
      service.login({ email: 'ana@x.com', password: 'senhaB' }),
    ).resolves.toEqual({ accessToken: 'minuscula' });
    await expect(
      service.login({ email: 'ana@x.com', password: 'senhaA' }),
    ).resolves.toEqual({ accessToken: 'maiuscula' });
  });

  it('senha errada ou e-mail sem conta → 401 com a mesma mensagem', async () => {
    const prisma = createPrismaMock();
    const service = new AuthService(prisma, { sign: () => 'tk' } as any);

    prisma.user.findMany.mockResolvedValue([]);
    await expect(
      service.login({ email: 'ninguem@x.com', password: 'x' }),
    ).rejects.toThrow('Email ou senha inválidos');

    prisma.user.findMany.mockResolvedValue([
      { id: 'u1', email: 'ana@x.com', password: await bcrypt.hash('certa', 4) },
    ] as any);
    await expect(
      service.login({ email: 'ana@x.com', password: 'errada' }),
    ).rejects.toThrow('Email ou senha inválidos');
  });
});
