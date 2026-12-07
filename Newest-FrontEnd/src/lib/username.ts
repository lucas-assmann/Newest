/**
 * Mesma regra da API: nome com letras (com acento), números e _.
 * É o que a menção (@nome) reconhece.
 */
export const USERNAME_PATTERN = /^[\p{L}\p{N}_]+$/u;
export const USERNAME_MESSAGE = "Nome só pode ter letras, números e _ (sem espaços)";

/** Divide o texto mantendo as menções como pedaços próprios. */
export const MENTION_SPLIT = /(@[\p{L}\p{N}_]+)/u;

/** Menção sendo digitada logo antes do cursor (o nome é o grupo 1). */
export const MENTION_TYPING = /@([\p{L}\p{N}_]*)$/u;
