import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from 'src/prisma/prisma.service';
import { AuthUser } from '../current-user.decorator';
import { JwtPayload } from './jwt-payload.interface';
import { passwordStamp } from './password-stamp';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * Além da assinatura e da validade, confere a cada requisição que a conta
   * ainda existe e que a senha não mudou desde o login (token antigo → 401).
   */
  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { password: true },
    });
    if (!user || payload.pwd !== passwordStamp(user.password)) {
      throw new UnauthorizedException('Sessão expirada. Entre de novo.');
    }
    return { id: payload.sub };
  }
}
