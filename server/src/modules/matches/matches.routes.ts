import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import * as matchesController from './matches.controller';

const router = Router();

// All routes require authentication and customer role
router.use(authenticate);
router.use(authorize('customer'));

/**
 * POST /api/matches/run/:eventId
 * Run face matching for the authenticated customer against an event
 */
router.post('/run/:eventId', matchesController.runMatching);

/**
 * GET /api/matches
 * Get all matches for the authenticated customer
 */
router.get('/', matchesController.getMatches);

/**
 * GET /api/matches/event/:eventId
 * Get matches for a specific event
 */
router.get('/event/:eventId', matchesController.getMatches);

/**
 * PATCH /api/matches/:matchId/hide
 * Hide a match (mark as incorrect)
 */
router.patch('/:matchId/hide', matchesController.hideMatch);

/**
 * PATCH /api/matches/:matchId/unhide
 * Unhide a match
 */
router.patch('/:matchId/unhide', matchesController.unhideMatch);

export default router;
