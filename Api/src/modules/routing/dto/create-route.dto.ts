import { z } from 'zod';

export const routeLocationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
});

export const routeProfileSchema = z.enum(['fastest', 'bike', 'hybrid']);

export const routePreferenceSchema = z.object({
  prioritizeBikeRoutes: z.boolean().optional().default(false),
  routeProfile: routeProfileSchema.optional(),
});

export const routeLocationsSchema = z.object({
  locations: z.array(routeLocationSchema).min(2).max(25),
});

export const createRouteSchema = routeLocationsSchema.extend(
  routePreferenceSchema.shape,
);

export const createRouteAlternativesSchema = routeLocationsSchema;

export type CreateRouteDto = z.infer<typeof createRouteSchema>;
export type CreateRouteAlternativesDto = z.infer<
  typeof createRouteAlternativesSchema
>;
export type RouteProfile = z.infer<typeof routeProfileSchema>;
