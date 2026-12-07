import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  /** Assina os tokens: curto demais fica fácil de adivinhar e forjar login. */
  JWT_SECRET: z.string().min(32, 'precisa ter pelo menos 32 caracteres'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Conta do Cloudinary: só imagens dela são aceitas (avatar e posts). */
  CLOUDINARY_CLOUD_NAME: z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/, 'nome da conta inválido'),
  /** E-mails de quem modera as denúncias, separados por vírgula. */
  ADMIN_EMAILS: z.string().optional(),
  /** Origens liberadas no CORS, separadas por vírgula. */
  CORS_ORIGINS: z.string().optional(),
  /** Sem elas, posts com imagem são recusados (a moderação não roda). */
  SIGHTENGINE_USER: z.string().optional(),
  SIGHTENGINE_SECRET: z.string().optional(),
  /** Limite de tentativas de login e de cadastro por IP, por janela de tempo. */
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(5),
  AUTH_RATE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  /** Requisições por minuto de cada conta logada, em qualquer rota. */
  USER_RATE_LIMIT: z.coerce.number().int().positive().default(120),
  /** Criar/editar post ou comentário e trocar avatar, por minuto, por conta. */
  WRITE_RATE_LIMIT: z.coerce.number().int().positive().default(10),
});

/** Usado pelo ConfigModule: o app nem sobe se faltar variável obrigatória. */
export function validateEnv(config: Record<string, unknown>) {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const missing = result.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Variáveis de ambiente inválidas ou faltando: ${missing}`);
  }
  return { ...config, ...result.data };
}

/** Origens usadas antes de existir CORS_ORIGINS (mantidas para não quebrar o deploy). */
const DEFAULT_CORS_ORIGINS = [
  'http://localhost:3001',
  'http://localhost:8080',
  'http://192.168.0.103:8080',
  'https://newest-app.vercel.app',
];

export function parseCorsOrigins(value: string | undefined): string[] {
  if (!value?.trim()) return DEFAULT_CORS_ORIGINS;
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
