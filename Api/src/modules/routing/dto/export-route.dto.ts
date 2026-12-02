import { z } from 'zod';
import {
  distinctRouteLocationsError,
  hasDistinctRouteLocations,
  routeLocationSchema,
  routePreferenceSchema,
} from './create-route.dto.js';

export const exportRouteSchema = z
  .object({
    locations: z.array(routeLocationSchema).min(2).max(25),
    name: z.string().trim().min(1).max(100).default('Odo bicycle route'),
  })
  .extend(routePreferenceSchema.shape)
  .refine(hasDistinctRouteLocations, distinctRouteLocationsError);

export type ExportRouteDto = z.infer<typeof exportRouteSchema>;
