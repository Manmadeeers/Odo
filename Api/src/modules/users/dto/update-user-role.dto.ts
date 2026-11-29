import { z } from 'zod';
import { UserRole } from '../entities/user.entity.js';

export const updateUserRoleSchema = z.object({
  role: z.enum(UserRole),
});

export type UpdateUserRoleDto = z.infer<typeof updateUserRoleSchema>;
