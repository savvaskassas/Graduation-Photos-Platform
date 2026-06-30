import { Router } from 'express';
import { photographersController } from './photographers.controller';

const router = Router();

/**
 * @route GET /api/photographers
 * @desc Get all photographers with optional search/filter
 * @access Public
 */
router.get('/', photographersController.getPhotographers.bind(photographersController));

/**
 * @route GET /api/photographers/:photographerId
 * @desc Get photographer by ID
 * @access Public
 */
router.get('/:photographerId', photographersController.getPhotographerById.bind(photographersController));

/**
 * @route GET /api/photographers/:photographerId/events
 * @desc Get events for a photographer with filtering
 * @access Public
 */
router.get('/:photographerId/events', photographersController.getPhotographerEvents.bind(photographersController));

export default router;
