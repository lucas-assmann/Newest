import { createHash } from 'crypto';

/**
 * "Marca" da senha atual que vai dentro do token. Ao trocar a senha, o hash
 * muda, a marca muda, e todos os tokens antigos deixam de valer.
 * É um resumo do hash (não da senha), curto e sem como voltar ao original.
 */
export function passwordStamp(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}
