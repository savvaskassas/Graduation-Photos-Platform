import { Request, Response } from 'express';
import { photographersService } from './photographers.service';
import {
  getPhotographersSchema,
  photographerIdSchema,
  photographerEventsSchema,
} from './photographers.validation';

export class PhotographersController {
  /**
   * GET /api/photographers
   * Search/list photographers
   */
  async getPhotographers(req: Request, res: Response) {
    try {
      const params = getPhotographersSchema.parse(req.query);
      const result = await photographersService.getPhotographers(params);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρες παράμετροι αναζήτησης',
          errors: error.errors,
        });
      }
      console.error('Error fetching photographers:', error);
      res.status(500).json({
        message: 'Αποτυχία φόρτωσης φωτογράφων',
      });
    }
  }

  /**
   * GET /api/photographers/:photographerId
   * Get photographer by ID
   */
  async getPhotographerById(req: Request, res: Response) {
    try {
      const { photographerId } = photographerIdSchema.parse(req.params);
      const photographer = await photographersService.getPhotographerById(
        photographerId
      );

      if (!photographer) {
        return res.status(404).json({
          message: 'Ο φωτογράφος δεν βρέθηκε',
        });
      }

      res.json(photographer);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρο ID φωτογράφου',
          errors: error.errors,
        });
      }
      console.error('Error fetching photographer:', error);
      res.status(500).json({
        message: 'Αποτυχία φόρτωσης φωτογράφου',
      });
    }
  }

  /**
   * GET /api/photographers/:photographerId/events
   * Get events for a photographer with filtering
   */
  async getPhotographerEvents(req: Request, res: Response) {
    try {
      const { photographerId } = photographerIdSchema.parse(req.params);
      const queryParams = photographerEventsSchema.parse(req.query);

      const result = await photographersService.getPhotographerEvents({
        photographerId,
        ...queryParams,
      });

      if (!result) {
        return res.status(404).json({
          message: 'Ο φωτογράφος δεν βρέθηκε',
        });
      }

      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          message: 'Μη έγκυρες παράμετροι φίλτρου',
          errors: error.errors,
        });
      }
      console.error('Error fetching photographer events:', error);
      res.status(500).json({
        message: 'Αποτυχία φόρτωσης εκδηλώσεων',
      });
    }
  }
}

export const photographersController = new PhotographersController();
