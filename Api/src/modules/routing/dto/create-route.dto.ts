import { z } from 'zod';

export const routeLocationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
});

export const routeProfileSchema = z.enum(['fastest', 'bike', 'hybrid']);

export function hasDistinctRouteLocations(input: {
  locations: Array<z.infer<typeof routeLocationSchema>>;
}): boolean {
  const [firstLocation] = input.locations;
  if (!firstLocation) return false;

  return input.locations.some(
    (location) =>
      location.lat !== firstLocation.lat || location.lon !== firstLocation.lon,
  );
}

export const distinctRouteLocationsError = {
  message: 'At least two route points must be at different locations',
  path: ['locations'],
};

export const routePreferenceSchema = z.object({
  prioritizeBikeRoutes: z.boolean().optional().default(false),
  routeProfile: routeProfileSchema.optional(),
});

export const routeLocationsSchema = z
  .object({
    locations: z.array(routeLocationSchema).min(2).max(25),
  })
  .refine(hasDistinctRouteLocations, distinctRouteLocationsError);

export const createRouteSchema = z
  .object({
    locations: z.array(routeLocationSchema).min(2).max(25),
  })
  .extend(routePreferenceSchema.shape)
  .refine(hasDistinctRouteLocations, distinctRouteLocationsError);

export const createRouteAlternativesSchema = routeLocationsSchema;

export type CreateRouteDto = z.infer<typeof createRouteSchema>;
export type CreateRouteAlternativesDto = z.infer<
  typeof createRouteAlternativesSchema
>;
export type RouteProfile = z.infer<typeof routeProfileSchema>;
