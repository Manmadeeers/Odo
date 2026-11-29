import { z } from 'zod';
import { routeLocationSchema } from './create-route.dto.js';

export const exportRouteSchema = z.object({
  locations: z.array(routeLocationSchema).min(2).max(25),
  name: z.string().trim().min(1).max(100).default('Odo bicycle route'),
});

export type ExportRouteDto = z.infer<typeof exportRouteSchema>;
