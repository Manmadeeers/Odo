import { z } from 'zod';

export const monthlyGoalsSchema = z.strictObject({
  paceSecondsPerKm: z.number().int().min(1).max(59999).nullable(),
  speedKmh: z.number().positive().max(1000).nullable(),
  distanceKm: z.number().positive().max(100000).nullable(),
});

export type MonthlyGoalsDto = z.infer<typeof monthlyGoalsSchema>;

export interface MonthlyProgress {
  month: string;
  goals: MonthlyGoalsDto;
  actual: MonthlyGoalsDto;
}
