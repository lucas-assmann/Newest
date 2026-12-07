import { Injectable } from '@nestjs/common';
import { filter, map, Observable, Subject } from 'rxjs';

/**
 * Avisos de "suas notificações mudaram", para o tempo real (SSE).
 * Fica na memória do servidor: funciona com uma instância só (o Render
 * gratuito roda uma). Com várias, precisaria de algo como Redis pub/sub.
 */
@Injectable()
export class NotificationEvents {
  private readonly changes = new Subject<string>();

  /** Avisa que as notificações dessas contas mudaram (nova ou removida). */
  changed(...userIds: string[]) {
    for (const userId of new Set(userIds)) this.changes.next(userId);
  }

  /** Só os avisos de uma conta. */
  forUser(userId: string): Observable<void> {
    return this.changes.pipe(
      filter((id) => id === userId),
      map(() => undefined),
    );
  }
}
