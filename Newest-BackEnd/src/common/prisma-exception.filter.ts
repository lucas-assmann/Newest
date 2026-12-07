import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/** Erros conhecidos do banco → resposta HTTP com mensagem em português. */
const KNOWN: Record<string, { status: number; message: string }> = {
  // Valor único repetido (ex.: dois cadastros com o mesmo e-mail ao mesmo tempo).
  P2002: { status: HttpStatus.CONFLICT, message: 'Esse registro já existe' },
  // Registro não existe mais (ex.: apagado entre a leitura e a escrita).
  P2025: { status: HttpStatus.NOT_FOUND, message: 'Registro não encontrado' },
  // Referência a algo que não existe (ex.: comentar num post já apagado).
  P2003: {
    status: HttpStatus.NOT_FOUND,
    message: 'O item relacionado não existe mais',
  },
};

/**
 * Antes, qualquer erro do Prisma que escapasse dos services virava 500.
 * Os conhecidos viram 409/404; os outros continuam 500, mas com mensagem
 * genérica (sem detalhes do banco) e registrados no log.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const known = KNOWN[error.code];

    if (!known) {
      this.logger.error(`Erro do banco ${error.code}: ${error.message}`);
    }
    const status = known?.status ?? HttpStatus.INTERNAL_SERVER_ERROR;
    response.status(status).json({
      statusCode: status,
      message: known?.message ?? 'Erro interno. Tente novamente.',
    });
  }
}
