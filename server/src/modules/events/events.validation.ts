import { z } from 'zod';

export const createEventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  university: z.string().min(2, 'University name is required'),
  department: z.string().min(2, 'Department is required'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid date format',
  }),
  location: z.string().min(3, 'Location is required'),
  description: z.string().optional(),
  coverImageUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
});

export const updateEventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').optional(),
  university: z.string().min(2, 'University name is required').optional(),
  department: z.string().min(2, 'Department is required').optional(),
  date: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: 'Invalid date format',
    })
    .optional(),
  location: z.string().min(3, 'Location is required').optional(),
  description: z.string().optional(),
  coverImageUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
