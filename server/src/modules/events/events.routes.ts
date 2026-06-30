import { Router } from 'express';
import { eventsController } from './events.controller';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { UserRole } from '@prisma/client';

const router = Router();

// All event routes require authentication
router.use(authenticate);

// Create event - photographers only
router.post('/', authorize(UserRole.photographer), eventsController.createEvent);

// Get my events - photographers only
router.get('/my-events', authorize(UserRole.photographer), eventsController.getMyEvents);

// Get single event - any authenticated user
router.get('/:id', eventsController.getEventById);

// Update event - photographers only (ownership checked in service)
router.put('/:id', authorize(UserRole.photographer), eventsController.updateEvent);

// Delete event - photographers only (ownership checked in service)
router.delete('/:id', authorize(UserRole.photographer), eventsController.deleteEvent);

export default router;
