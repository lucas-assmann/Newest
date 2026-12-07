import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { sameEmail } from 'src/common/email.schema';
import { PrismaService } from 'src/prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './jwt/jwt-payload.interface';
import { passwordStamp } from './jwt/password-stamp';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login({ email, password }: LoginDto) {
    const user = await this.prisma.user.findFirst({
      where: { email: sameEmail(email) },
      select: { id: true, password: true },
    });

    // Mesma mensagem para email e senha errados (não revela quem tem conta).
    const passwordMatch =
      user && (await bcrypt.compare(password, user.password));
    if (!user || !passwordMatch) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    return { accessToken: this.issueToken(user) };
  }

  /** Token de login: id da conta + marca da senha atual. */
  issueToken(user: { id: string; password: string }) {
    const payload: JwtPayload = {
      sub: user.id,
      pwd: passwordStamp(user.password),
    };
    return this.jwtService.sign(payload);
  }
}
