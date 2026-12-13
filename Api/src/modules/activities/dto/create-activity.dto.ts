import { z } from 'zod';
import { ActivityMode } from '../entities/tracked-activity.entity.js';

const trackedPointSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  recordedAt: z.iso.datetime({ offset: true }),
  accuracyMeters: z.number().finite().nonnegative().max(10_000),
  altitudeMeters: z.number().finite().min(-1_000).max(20_000).nullable(),
  speedMetersPerSecond: z.number().finite().nonnegative().max(200).nullable(),
});

export const createActivitySchema = z
  .object({
    clientId: z.uuid(),
    plannedRouteId: z.uuid().nullable().optional().default(null),
    plannedRouteName: z.string().trim().min(1).max(100).nullable().optional(),
    startedAt: z.iso.datetime({ offset: true }),
    finishedAt: z.iso.datetime({ offset: true }),
    durationSeconds: z.number().int().nonnegative().max(604_800),
    distanceMeters: z.number().int().nonnegative().max(10_000_000),
    mode: z.enum(ActivityMode).optional().default(ActivityMode.RIDE),
    points: z.array(trackedPointSchema).min(1).max(100_000),
  })
  .refine(
    (input) => Date.parse(input.finishedAt) >= Date.parse(input.startedAt),
    {
      message: 'Finish time must not be before start time',
      path: ['finishedAt'],
    },
  );

export type CreateActivityDto = z.infer<typeof createActivitySchema>;
