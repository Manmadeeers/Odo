import { z } from 'zod';

export const updateTerritoryColorSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex color'),
});

export type UpdateTerritoryColorDto = z.infer<
  typeof updateTerritoryColorSchema
>;
