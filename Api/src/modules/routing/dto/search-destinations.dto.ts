import { z } from 'zod';

export const searchDestinationsSchema = z.object({
  query: z.string().trim().min(1).max(140).regex(/\p{L}/u),
  locale: z.enum(['en', 'ru', 'be']).default('en'),
});

export type SearchDestinationsDto = z.infer<typeof searchDestinationsSchema>;
