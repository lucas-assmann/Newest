/**
 * Caracteres de um nome de usuário: letras (com acento), números e _.
 * É o mesmo conjunto que a menção (@nome) reconhece, então todo nome
 * novo pode ser mencionado.
 */
export const USERNAME_PATTERN = /^[\p{L}\p{N}_]+$/u;

/** @nome dentro de um texto (o nome é o grupo 1). */
export const MENTION_PATTERN = /@([\p{L}\p{N}_]+)/gu;

export const USERNAME_MESSAGE =
  'Nome só pode ter letras, números e _ (sem espaços)';
