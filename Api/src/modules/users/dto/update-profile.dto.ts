import { z } from 'zod';
import { BikeType, CyclingLevel } from '../entities/user.entity.js';

const nullableTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullable()
    .transform((value) => value || null);

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(50).optional(),
    cyclingLevel: z.enum(CyclingLevel).optional(),
    bikeType: z.enum(BikeType).nullable().optional(),
    city: nullableTrimmedString(100).optional(),
    bio: nullableTrimmedString(280).optional(),
  })
  .refine((profile) => Object.keys(profile).length > 0, {
    message: 'At least one profile field is required',
  });

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
