import prisma from '../../lib/prisma';
import { AppError } from '../../utils/errors';
import { UpdatePricingInput } from './pricing.validation';

class PricingService {
  async updateEventPricing(
    eventId: string,
    photographerId: string,
    data: UpdatePricingInput
  ) {
    // Verify ownership
    const event = await prisma.event.findFirst({
      where: {
        id: eventId,
        photographerId,
      },
    });

    if (!event) {
      throw new AppError('Event not found or unauthorized', 403);
    }

    // Update pricing
    const updated = await prisma.event.update({
      where: { id: eventId },
      data: {
        singlePhotoPrice: data.singlePhotoPrice,
        fivePhotoPackPrice: data.fivePhotoPackPrice,
        fullGalleryPrice: data.fullGalleryPrice,
        ...(data.currency && { currency: data.currency }),
      },
    });

    return updated;
  }

  async getEventPricing(eventId: string) {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        singlePhotoPrice: true,
        fivePhotoPackPrice: true,
        fullGalleryPrice: true,
        currency: true,
      },
    });

    if (!event) {
      throw new AppError('Event not found', 404);
    }

    return event;
  }
}

export const pricingService = new PricingService();
