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
    // Contas antigas podem ter o mesmo e-mail com maiúsculas diferentes
    // ("Ana@x.com" e "ana@x.com"). Com findFirst, uma delas nunca mais
    // entraria; então a senha é conferida em cada uma, a de e-mail igual primeiro.
    const candidates = await this.prisma.user.findMany({
      where: { email: sameEmail(email) },
      select: { id: true, email: true, password: true },
    });
    candidates.sort(
      (a, b) => Number(b.email === email) - Number(a.email === email),
    );

    for (const user of candidates) {
      if (await bcrypt.compare(password, user.password)) {
        return { accessToken: this.issueToken(user) };
      }
    }

    // Mesma mensagem para email e senha errados (não revela quem tem conta).
    throw new UnauthorizedException('Email ou senha inválidos');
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
