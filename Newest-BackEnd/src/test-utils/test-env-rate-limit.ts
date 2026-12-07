// Ambiente do teste de limite de tentativas: igual ao test-env, mas com
// limites baixos (login/cadastro 2, por conta 3, escrita 2). Precisa ser importado ANTES do AppModule.
import './test-env';

process.env.AUTH_RATE_LIMIT = '2';
process.env.USER_RATE_LIMIT = '3';
process.env.WRITE_RATE_LIMIT = '2';
