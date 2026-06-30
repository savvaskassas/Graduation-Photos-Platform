import { Response } from 'express';
import { AuthRequest } from '../../types';
import { publicEventsService } from './publicEvents.service';
import { matchingService } from '../../services/matching/matching.service';
import { eventIdSchema, scanEventSchema } from './publicEvents.validation';
import prisma from '../../lib/prisma';

export class PublicEventsController {
  /**
   * GET /api/events/public/:eventId
   * Get public event details
   */
  async getPublicEvent(req: AuthRequest, res: Response) {
    try {
      const { eventId } = eventIdSchema.parse(req.params);
      const event = await publicEventsService.getPublicEventById(eventId);

      if (!event) {
        return res.status(404).json({
          message: 'Η εκδήλωση δεν βρέθηκε',
        });
      }

      res.json(event);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρο ID εκδήλωσης',
          errors: error.errors,
        });
      }
      console.error('Error fetching public event:', error);
      res.status(500).json({
        message: 'Αποτυχία φόρτωσης εκδήλωσης',
      });
    }
  }

  /**
   * GET /api/events/public/:eventId/photos
   * Get preview photos for an event
   */
  async getEventPreviewPhotos(req: AuthRequest, res: Response) {
    try {
      const { eventId } = eventIdSchema.parse(req.params);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 12;

      const photos = await publicEventsService.getEventPreviewPhotos(eventId, limit);
      res.json({ photos });
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρο ID εκδήλωσης',
          errors: error.errors,
        });
      }
      console.error('Error fetching event preview photos:', error);
      res.status(500).json({
        message: 'Αποτυχία φόρτωσης προεπισκόπησης φωτογραφιών',
      });
    }
  }

  /**
   * POST /api/events/:eventId/scan
   * Trigger face matching for the logged-in customer within this event
   * Requires authentication and face profile
   */
  async scanEvent(req: AuthRequest, res: Response) {
    try {
      const { eventId } = scanEventSchema.parse(req.params);
      const customerId = req.user!.userId;

      // Check if customer has face profile
      const faceProfile = await prisma.customerFaceProfile.findUnique({
        where: { customerId },
        select: { id: true, processingStatus: true },
      });

      if (!faceProfile) {
        return res.status(400).json({
          message: 'Δεν έχετε προφίλ προσώπου. Παρακαλώ ανεβάστε μια selfie πρώτα.',
          requiresFaceProfile: true,
        });
      }

      if (faceProfile.processingStatus !== 'PROCESSED') {
        return res.status(400).json({
          message: 'Η selfie σας βρίσκεται ακόμα υπό επεξεργασία. Παρακαλώ δοκιμάστε ξανά σε λίγο.',
          requiresProcessing: true,
          processingStatus: faceProfile.processingStatus,
        });
      }

      // Run matching for this event
      const matches = await matchingService.runMatching(customerId, {
        eventId,
      });

      // Store matches
      await matchingService.storeMatches(customerId, eventId, matches);

      res.json({
        success: true,
        eventId,
        matchCount: matches.length,
      });
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρο ID εκδήλωσης',
          errors: error.errors,
        });
      }
      console.error('Error scanning event:', error);
      res.status(500).json({
        message: 'Αποτυχία σάρωσης εκδήλωσης',
      });
    }
  }

  /**
   * GET /api/events/:eventId/my-matches
   * Get customer's matches for this specific event
   * Requires authentication
   */
  async getEventMatches(req: AuthRequest, res: Response) {
    try {
      const { eventId } = eventIdSchema.parse(req.params);
      const customerId = req.user!.userId;

      const matches = await publicEventsService.getEventMatchesForCustomer(
        eventId,
        customerId
      );

      res.json({
        eventId,
        matches,
        total: matches.length,
      });
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρο ID εκδήλωσης',
          errors: error.errors,
        });
      }
      console.error('Error fetching event matches:', error);
      res.status(500).json({
        message: 'Αποτυχία φόρτωσης αποτελεσμάτων',
      });
    }
  }
}

export const publicEventsController = new PublicEventsController();
