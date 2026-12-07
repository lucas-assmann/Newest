import { z } from 'zod';

/** O bcrypt só usa os primeiros 72 bytes da senha; o resto seria ignorado. */
export const MAX_PASSWORD_BYTES = 72;

/** Senha nova (cadastro e troca): 6 a 72 bytes. */
export const newPassword = () =>
  z
    .string()
    .min(6, 'Senha deve ter pelo menos 6 caracteres')
    .refine(
      (value) => Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES,
      'Senha pode ter no máximo 72 caracteres',
    );

/**
 * Senha digitada para conferir (login, senha atual, excluir conta).
 * Tem teto só para ninguém mandar textos enormes para o bcrypt.
 */
export const typedPassword = (message: string) =>
  z.string().min(1, message).max(200, 'Senha longa demais');
