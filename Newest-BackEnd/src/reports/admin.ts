import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';

/** E-mails de quem modera, da variável ADMIN_EMAILS ("a@x.com, b@y.com"). */
export function adminEmails(value: string | undefined): Set<string> {
  return new Set(
    (value ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

@Injectable()
export class AdminService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  isAdminEmail(email: string | null | undefined) {
    if (!email) return false;
    return adminEmails(this.config.get<string>('ADMIN_EMAILS')).has(
      email.toLowerCase(),
    );
  }

  async isAdmin(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return !!user && this.isAdminEmail(user.email);
  }
}

/** Só deixa passar quem está em ADMIN_EMAILS (roda depois do JWT). */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly admin: AdminService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{ user?: { id: string } }>();
    if (req.user && (await this.admin.isAdmin(req.user.id))) return true;
    throw new ForbiddenException('Só a moderação pode acessar');
  }
}
