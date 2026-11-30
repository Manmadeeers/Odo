import { z } from 'zod';

export const shareRouteSchema = z.object({
  isShared: z.boolean(),
});

export type ShareRouteDto = z.infer<typeof shareRouteSchema>;
