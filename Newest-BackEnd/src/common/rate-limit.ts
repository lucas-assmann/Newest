import { ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerOptions } from '@nestjs/throttler';

/**
 * Limites de requisições (registrados no AppModule, aplicados por um guard global).
 *
 * - `auth`: login e cadastro, por IP (padrão 5/min). Rotas com @AuthRateLimit().
 * - `user`: qualquer rota de quem está logado, por conta (padrão 120/min).
 * - `write`: ações que gravam ou gastam a cota do Sightengine, por conta
 *   (padrão 10/min). Rotas com @WriteRateLimit().
 *
 * Os limites por conta usam o id do token, não o IP: mudar o IP ou o
 * cabeçalho X-Forwarded-For não ajuda a passar deles.
 */
export const AUTH_THROTTLER = 'auth';
export const USER_THROTTLER = 'user';
export const WRITE_THROTTLER = 'write';

const RATE_LIMIT_KIND = 'rate-limit:kind';
type Kind = typeof AUTH_THROTTLER | typeof WRITE_THROTTLER;

/** Login e cadastro: limite por IP. */
export const AuthRateLimit = () =>
  SetMetadata(RATE_LIMIT_KIND, AUTH_THROTTLER satisfies Kind);

/** Criar/editar conteúdo e trocar avatar: limite mais apertado por conta. */
export const WriteRateLimit = () =>
  SetMetadata(RATE_LIMIT_KIND, WRITE_THROTTLER satisfies Kind);

type Req = { ip?: string; ips?: string[]; user?: { id?: string } };

const kindOf = (context: ExecutionContext): Kind | undefined =>
  Reflect.getMetadata(RATE_LIMIT_KIND, context.getHandler()) as
    | Kind
    | undefined;

const userId = (context: ExecutionContext) =>
  context.switchToHttp().getRequest<Req>().user?.id;

/** IP de quem acessa. Atrás do proxy do Render, vem do X-Forwarded-For. */
const byIp = (req: Req) =>
  Promise.resolve(req.ips?.[0] ?? req.ip ?? 'desconhecido');

/** Conta logada (o JwtAuthGuard roda antes e preenche req.user). */
const byUser = (req: Req) => Promise.resolve(`user:${req.user?.id}`);

/**
 * Chave dos limites por conta: só o nome do limite e a conta. A chave padrão
 * do throttler inclui o controller e o método, o que daria um contador por
 * rota (10 posts + 10 comentários + 10 denúncias por minuto, e assim por diante).
 */
const perAccountKey = (
  _context: ExecutionContext,
  tracker: string,
  throttlerName: string,
) => `${throttlerName}:${tracker}`;

export function rateLimitThrottlers(config: ConfigService): ThrottlerOptions[] {
  const minute = (key: string) => config.getOrThrow<number>(key) * 1000;
  return [
    {
      name: AUTH_THROTTLER,
      limit: config.getOrThrow<number>('AUTH_RATE_LIMIT'),
      ttl: minute('AUTH_RATE_TTL_SECONDS'),
      getTracker: byIp,
      skipIf: (ctx) => kindOf(ctx) !== AUTH_THROTTLER,
    },
    {
      name: USER_THROTTLER,
      limit: config.getOrThrow<number>('USER_RATE_LIMIT'),
      ttl: 60_000,
      getTracker: byUser,
      generateKey: perAccountKey,
      // Rotas públicas (sem conta) ficam de fora: login/cadastro têm o `auth`.
      skipIf: (ctx) => !userId(ctx),
    },
    {
      name: WRITE_THROTTLER,
      limit: config.getOrThrow<number>('WRITE_RATE_LIMIT'),
      ttl: 60_000,
      getTracker: byUser,
      generateKey: perAccountKey,
      skipIf: (ctx) => kindOf(ctx) !== WRITE_THROTTLER || !userId(ctx),
    },
  ];
}

/** Mensagem do 429: login/cadastro falam em tentativas; o resto, em ações. */
export function rateLimitMessage(
  _context: ExecutionContext,
  detail: { tracker: string },
) {
  return detail.tracker.startsWith('user:')
    ? 'Muitas ações seguidas. Aguarde um minuto e tente de novo.'
    : 'Muitas tentativas. Aguarde um minuto e tente de novo.';
}

/** Guard global dos limites. Registrado depois do JwtAuthGuard (ver AuthModule). */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {}
