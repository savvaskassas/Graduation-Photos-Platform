import { Response } from 'express';
import { AuthRequest } from '../../types';
import { eventsService } from './events.service';
import { createEventSchema, updateEventSchema } from './events.validation';
import { asyncHandler } from '../../utils/errors';
import { sendSuccess, sendError } from '../../utils/response';
import { z } from 'zod';

export class EventsController {
  createEvent = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    try {
      const validatedData = createEventSchema.parse(req.body);
      const event = await eventsService.createEvent(req.user.userId, validatedData);

      sendSuccess(res, 'Event created successfully', { event }, 201);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  getMyEvents = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const events = await eventsService.getMyEvents(req.user.userId);
    sendSuccess(res, 'Events retrieved successfully', { events });
  });

  getEventById = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const event = await eventsService.getEventById(id);
    sendSuccess(res, 'Event retrieved successfully', { event });
  });

  updateEvent = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const { id } = req.params;

    try {
      const validatedData = updateEventSchema.parse(req.body);
      const event = await eventsService.updateEvent(id, req.user.userId, validatedData);

      sendSuccess(res, 'Event updated successfully', { event });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  deleteEvent = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const { id } = req.params;
    await eventsService.deleteEvent(id, req.user.userId);

    sendSuccess(res, 'Event deleted successfully');
  });
}

export const eventsController = new EventsController();
