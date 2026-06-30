import { Router } from 'express';
import { publicEventsController } from './publicEvents.controller';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { UserRole } from '@prisma/client';

const router = Router();

/**
 * @route GET /api/events/public/:eventId
 * @desc Get public event details
 * @access Public
 */
router.get('/public/:eventId', publicEventsController.getPublicEvent.bind(publicEventsController));

/**
 * @route GET /api/events/public/:eventId/photos
 * @desc Get preview photos for an event
 * @access Public
 */
router.get('/public/:eventId/photos', publicEventsController.getEventPreviewPhotos.bind(publicEventsController));

/**
 * @route POST /api/events/:eventId/scan
 * @desc Trigger face matching for customer within this event
 * @access Private (Customer only)
 */
router.post('/:eventId/scan', authenticate, authorize(UserRole.customer), publicEventsController.scanEvent.bind(publicEventsController));

/**
 * @route GET /api/events/:eventId/my-matches
 * @desc Get customer's matches for this event
 * @access Private (Customer only)
 */
router.get('/:eventId/my-matches', authenticate, authorize(UserRole.customer), publicEventsController.getEventMatches.bind(publicEventsController));

export default router;
