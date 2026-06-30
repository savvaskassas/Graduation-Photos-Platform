import { Response } from 'express';
import { AuthRequest } from '../../types';
import { matchingService } from '../../services/matching/matching.service';
import { transformPhotoUrls } from '../../utils/photo-urls';
import {
  runMatchingSchema,
  getMatchesSchema,
  hideMatchSchema,
  unhideMatchSchema,
} from './matches.validation';

/**
 * Run face matching for authenticated customer against an event
 */
export const runMatching = async (req: AuthRequest, res: Response) => {
  try {
    const validated = runMatchingSchema.parse({
      params: req.params,
      query: req.query,
    });

    const customerId = req.user!.userId;
    const { eventId } = validated.params;
    const { threshold, topN } = validated.query || {};

    // Run matching engine
    const matches = await matchingService.runMatching(customerId, {
      eventId,
      threshold,
      topN,
    });

    // Store matches in database
    await matchingService.storeMatches(customerId, eventId, matches);

    res.json({
      success: true,
      data: {
        eventId,
        matchCount: matches.length,
        matches: matches.map((m) => ({
          photoId: m.photoId,
          faceId: m.faceId,
          similarityScore: m.similarityScore,
          photo: transformPhotoUrls(m.photo),
        })),
      },
    });
  } catch (error: any) {
    console.error('Error running matching:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to run matching',
    });
  }
};

/**
 * Get customer's matches
 * Optionally filtered by event
 */
export const getMatches = async (req: AuthRequest, res: Response) => {
  try {
    const validated = getMatchesSchema.parse({
      params: req.params,
      query: req.query,
    });

    const customerId = req.user!.userId;
    const eventId = validated.params?.eventId;
    const includeHidden = validated.query?.includeHidden || false;

    const matches = await matchingService.getCustomerMatches(customerId, {
      eventId,
      includeHidden,
    });

    res.json({
      success: true,
      data: matches,
    });
  } catch (error: any) {
    console.error('Error getting matches:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to get matches',
    });
  }
};

/**
 * Hide a match (mark as incorrect)
 */
export const hideMatch = async (req: AuthRequest, res: Response) => {
  try {
    const validated = hideMatchSchema.parse({
      params: req.params,
    });

    const customerId = req.user!.userId;
    const { matchId } = validated.params;

    await matchingService.hideMatch(matchId, customerId);

    res.json({
      success: true,
      message: 'Match hidden successfully',
    });
  } catch (error: any) {
    console.error('Error hiding match:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to hide match',
    });
  }
};

/**
 * Unhide a match
 */
export const unhideMatch = async (req: AuthRequest, res: Response) => {
  try {
    const validated = unhideMatchSchema.parse({
      params: req.params,
    });

    const customerId = req.user!.userId;
    const { matchId } = validated.params;

    await matchingService.unhideMatch(matchId, customerId);

    res.json({
      success: true,
      message: 'Match unhidden successfully',
    });
  } catch (error: any) {
    console.error('Error unhiding match:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to unhide match',
    });
  }
};
