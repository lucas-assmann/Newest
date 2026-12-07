import { firstValueFrom, take, toArray } from 'rxjs';
import { NotificationService } from './notification.service';
import { NotificationEvents } from './notification-events';
import { createPrismaMock } from 'src/test-utils/prisma-mock';

describe('NotificationEvents (tempo real)', () => {
  it('cada conta só recebe os próprios avisos', async () => {
    const events = new NotificationEvents();
    const daAna = firstValueFrom(
      events.forUser('ana').pipe(take(2), toArray()),
    );

    events.changed('bia');
    events.changed('ana');
    events.changed('ana', 'bia');

    await expect(daAna).resolves.toHaveLength(2);
  });

  it('a mesma conta repetida num aviso conta uma vez só', () => {
    const events = new NotificationEvents();
    const seen: unknown[] = [];
    events.forUser('ana').subscribe((v) => seen.push(v));
    events.changed('ana', 'ana');
    expect(seen).toHaveLength(1);
  });

  describe('quem avisa', () => {
    const prisma = createPrismaMock();
    const events = new NotificationEvents();
    const service = new NotificationService(prisma, events);
    const spy = jest.spyOn(events, 'changed');

    beforeEach(() => spy.mockClear());

    it('menção avisa quem foi mencionado', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'bia' }] as any);
      await service.notifyMentions('oi @bia', 'ana', 'p1');
      expect(spy).toHaveBeenCalledWith('bia');
    });

    it('sem ninguém mencionado, não avisa', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      await service.notifyMentions('oi @ninguem', 'ana', 'p1');
      expect(spy).not.toHaveBeenCalled();
    });

    it('"marcar todas como lidas" avisa a própria conta (outras abas)', async () => {
      await service.markAllAsRead('ana');
      expect(spy).toHaveBeenCalledWith('ana');
    });
  });
});
