import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { vi } from 'vitest';
import { monthlyGoalsSchema } from './dto/monthly-goals.dto.js';
import type { MonthlyGoal } from './entities/monthly-goal.entity.js';
import type { TrackedActivity } from './entities/tracked-activity.entity.js';
import { MonthlyGoalsService } from './monthly-goals.service.js';

const goals = { distanceKm: 300, speedKmh: 22.5, paceSecondsPerKm: 160 };
const empty = { distanceKm: null, speedKmh: null, paceSecondsPerKm: null };

function setup() {
  const repository = {
    upsert: vi.fn(),
    delete: vi.fn(),
    findOneBy: vi.fn(),
  };
  const query = {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getRawOne: vi.fn(),
  };
  const service = new MonthlyGoalsService(
    repository as unknown as Repository<MonthlyGoal>,
    {
      createQueryBuilder: () => query,
    } as unknown as Repository<TrackedActivity>,
  );
  return { service, repository, query };
}

describe('MonthlyGoalsService', () => {
  it('uses the owner and half-open UTC month, including the year boundary', async () => {
    const { service, repository, query } = setup();
    repository.findOneBy.mockResolvedValue({ ...goals, userId: 'rider' });
    query.getRawOne.mockResolvedValue({ meters: '30000', seconds: '4500' });
    const data = await service.read('rider', '2026-12');
    expect(repository.findOneBy).toHaveBeenCalledWith({
      userId: 'rider',
      month: '2026-12',
    });
    expect(query.where).toHaveBeenCalledWith('ride.userId = :userId', {
      userId: 'rider',
    });
    expect(query.andWhere).toHaveBeenCalledWith(
      'ride.startedAt >= :start AND ride.startedAt < :end',
      {
        start: new Date('2026-12-01T00:00:00Z'),
        end: new Date('2027-01-01T00:00:00Z'),
      },
    );
    expect(data.goals).toEqual(goals);
    expect(data.actual).toEqual({
      distanceKm: 30,
      speedKmh: 24,
      paceSecondsPerKm: 150,
    });
  });

  it('returns zero distance and undefined averages for an empty month', async () => {
    const { service, query } = setup();
    query.getRawOne.mockResolvedValue({ meters: null, seconds: null });
    const data = await service.read('rider', '2028-02');
    expect(data.goals).toEqual(empty);
    expect(data.actual).toEqual({ ...empty, distanceKm: 0 });
  });

  it('replaces only the authenticated rider’s targets for the specified month', async () => {
    const { service, repository } = setup();
    const partial = { ...goals, speedKmh: null };
    await service.update('rider', '2026-03', partial);
    expect(repository.upsert).toHaveBeenCalledWith(
      { userId: 'rider', month: '2026-03', ...partial },
      ['userId', 'month'],
    );
    await service.update('rider', '2026-03', empty);
    expect(repository.delete).toHaveBeenCalledWith({
      userId: 'rider',
      month: '2026-03',
    });
  });

  it('rejects invalid months and targets before accessing storage', async () => {
    const { service, repository } = setup();
    await expect(service.read('rider', '2026-13')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.update('rider', '2026-1', goals)).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.upsert).not.toHaveBeenCalled();
    for (const invalid of [
      { speedKmh: 0 },
      { distanceKm: -1 },
      { paceSecondsPerKm: 1.5 },
      { userId: 'other' },
    ]) {
      expect(
        monthlyGoalsSchema.safeParse({ ...goals, ...invalid }).success,
      ).toBe(false);
    }
    expect(monthlyGoalsSchema.parse(empty)).toEqual(empty);
  });
});
