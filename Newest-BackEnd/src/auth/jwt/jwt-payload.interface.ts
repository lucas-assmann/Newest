export interface JwtPayload {
  /** id do usuário (UUID) */
  sub: string;
  /** Marca da senha atual (ver password-stamp.ts). Trocou a senha, o token cai. */
  pwd: string;
}
