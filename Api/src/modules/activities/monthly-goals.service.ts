import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type {
  MonthlyGoalsDto,
  MonthlyProgress,
} from './dto/monthly-goals.dto.js';
import { MonthlyGoal } from './entities/monthly-goal.entity.js';
import { TrackedActivity } from './entities/tracked-activity.entity.js';

function monthBounds(month: string) {
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new BadRequestException('Expected a month in YYYY-MM format');
  }
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { start, end };
}

@Injectable()
export class MonthlyGoalsService {
  constructor(
    @InjectRepository(MonthlyGoal)
    private readonly goals: Repository<MonthlyGoal>,
    @InjectRepository(TrackedActivity)
    private readonly activities: Repository<TrackedActivity>,
  ) {}

  async read(userId: string, month: string): Promise<MonthlyProgress> {
    const { start, end } = monthBounds(month);
    const [target, totals] = await Promise.all([
      this.goals.findOneBy({ userId, month }),
      this.activities
        .createQueryBuilder('ride')
        .select('SUM(ride.distanceMeters)', 'meters')
        .addSelect('SUM(ride.durationSeconds)', 'seconds')
        .where('ride.userId = :userId', { userId })
        .andWhere('ride.startedAt >= :start AND ride.startedAt < :end', {
          start,
          end,
        })
        .andWhere('ride.durationSeconds > 0 AND ride.distanceMeters > 0')
        .getRawOne<{ meters: string | null; seconds: string | null }>(),
    ]);
    const distanceKm = Number(totals?.meters ?? 0) / 1000;
    const seconds = Number(totals?.seconds ?? 0);
    return {
      month,
      goals: {
        paceSecondsPerKm: target?.paceSecondsPerKm ?? null,
        speedKmh: target?.speedKmh ?? null,
        distanceKm: target?.distanceKm ?? null,
      },
      actual: {
        distanceKm,
        paceSecondsPerKm: distanceKm ? seconds / distanceKm : null,
        speedKmh: seconds ? (distanceKm * 3600) / seconds : null,
      },
    };
  }

  async update(
    userId: string,
    month: string,
    input: MonthlyGoalsDto,
  ): Promise<MonthlyGoalsDto> {
    monthBounds(month);
    if (Object.values(input).every((value) => value === null)) {
      await this.goals.delete({ userId, month });
    } else {
      await this.goals.upsert({ userId, month, ...input }, ['userId', 'month']);
    }
    return input;
  }
}
