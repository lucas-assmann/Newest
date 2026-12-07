import { z } from 'zod';

/** E-mail sem espaços e em minúsculas: "Ana@X.com " e "ana@x.com" são o mesmo. */
export const emailField = () =>
  z.string().trim().toLowerCase().email('Email inválido');

/**
 * Busca de e-mail sem diferenciar maiúsculas. Contas antigas podem ter sido
 * gravadas com maiúscula (em 07/12/2026 eram 2 em produção).
 */
export const sameEmail = (email: string) => ({
  equals: email,
  mode: 'insensitive' as const,
});
