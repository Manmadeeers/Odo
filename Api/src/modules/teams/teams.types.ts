import { z } from 'zod';

export const createTeamSchema = z.strictObject({
  name: z.string().trim().min(1).max(60),
});
export const addMemberSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(50),
  riderId: z.uuid().optional(),
});

export type CreateTeamDto = z.infer<typeof createTeamSchema>;
export type AddMemberDto = z.infer<typeof addMemberSchema>;

export interface RiderSuggestion {
  id: string;
  displayName: string;
}

export interface TeamSummary {
  id: string;
  name: string;
  isAdmin: boolean;
  members: (RiderSuggestion & { isAdmin: boolean })[];
}
