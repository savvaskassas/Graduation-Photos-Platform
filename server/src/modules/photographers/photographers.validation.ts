import { z } from 'zod';

export const getPhotographersSchema = z.object({
  search: z.string().optional(),
  city: z.string().optional(),
  page: z.string().transform(Number).pipe(z.number().int().positive()).optional(),
  limit: z.string().transform(Number).pipe(z.number().int().positive().max(100)).optional(),
});

export const photographerIdSchema = z.object({
  photographerId: z.string().cuid(),
});

export const photographerEventsSchema = z.object({
  search: z.string().optional(),
  university: z.string().optional(),
  department: z.string().optional(),
  location: z.string().optional(),
  year: z.string().transform(Number).pipe(z.number().int().min(2000).max(2100)).optional(),
  page: z.string().transform(Number).pipe(z.number().int().positive()).optional(),
  limit: z.string().transform(Number).pipe(z.number().int().positive().max(100)).optional(),
});
