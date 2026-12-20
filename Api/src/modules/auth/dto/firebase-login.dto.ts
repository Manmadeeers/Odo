import { z } from 'zod';

export const firebaseLoginSchema = z.object({
  idToken: z.string().trim().min(100).max(16_384),
});

export type FirebaseLoginDto = z.infer<typeof firebaseLoginSchema>;
