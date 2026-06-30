import prisma from '../../lib/prisma';
import { AppError } from '../../utils/errors';
import { CreateEventInput, UpdateEventInput } from './events.validation';
import { rekognitionService } from '../../services/aws/rekognition.service';

export class EventsService {
  async createEvent(photographerId: string, input: CreateEventInput) {
    const event = await prisma.event.create({
      data: {
        title: input.title,
        university: input.university,
        department: input.department,
        date: new Date(input.date),
        location: input.location,
        description: input.description || null,
        coverImageUrl: input.coverImageUrl || null,
        photographerId,
      },
      include: {
        photographer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    // Create a Rekognition collection for this event.
    // Runs after the DB insert so a collection is never created for a
    // failed event row. Failures here are non-fatal — the collection will
    // be lazily created on the first photo upload or match attempt.
    const collectionId = rekognitionService.buildCollectionId(event.id);
    try {
      await rekognitionService.createCollection(collectionId);
      await prisma.event.update({
        where: { id: event.id },
        data: { rekognitionCollectionId: collectionId },
      });
    } catch (err: any) {
      console.error(
        `[EVENTS] Rekognition collection creation deferred for event=${event.id}: ${err.message}`,
      );
    }

    return event;
  }

  async getMyEvents(photographerId: string) {
    const events = await prisma.event.findMany({
      where: {
        photographerId,
      },
      orderBy: {
        date: 'desc',
      },
      include: {
        photographer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    return events;
  }

  async getEventById(eventId: string) {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        photographer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!event) {
      throw new AppError('Event not found', 404);
    }

    return event;
  }

  async updateEvent(eventId: string, photographerId: string, input: UpdateEventInput) {
    // Check if event exists and belongs to photographer
    const existingEvent = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (existingEvent.photographerId !== photographerId) {
      throw new AppError('You are not authorized to update this event', 403);
    }

    // Update event
    const updatedEvent = await prisma.event.update({
      where: { id: eventId },
      data: {
        ...(input.title && { title: input.title }),
        ...(input.university && { university: input.university }),
        ...(input.department && { department: input.department }),
        ...(input.date && { date: new Date(input.date) }),
        ...(input.location && { location: input.location }),
        ...(input.description !== undefined && { description: input.description || null }),
        ...(input.coverImageUrl !== undefined && { coverImageUrl: input.coverImageUrl || null }),
      },
      include: {
        photographer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    return updatedEvent;
  }

  async deleteEvent(eventId: string, photographerId: string) {
    // Check if event exists and belongs to photographer
    const existingEvent = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (existingEvent.photographerId !== photographerId) {
      throw new AppError('You are not authorized to delete this event', 403);
    }

    // Delete Rekognition collection first — non-fatal so stale collections
    // don't block the user's delete. An orphaned collection can be cleaned
    // up by an ops sweep if needed.
    if (existingEvent.rekognitionCollectionId) {
      try {
        await rekognitionService.deleteCollection(existingEvent.rekognitionCollectionId);
      } catch (err: any) {
        console.error(
          `[EVENTS] Failed to delete Rekognition collection for event=${eventId}: ${err.message}`,
        );
      }
    }

    // Delete event (cascades to photos, faces, matches via FK)
    await prisma.event.delete({
      where: { id: eventId },
    });

    return { message: 'Event deleted successfully' };
  }
}

export const eventsService = new EventsService();
