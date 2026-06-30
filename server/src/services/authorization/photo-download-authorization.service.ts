import prisma from '../../lib/prisma';
import { OrderStatus, CartItemType } from '@prisma/client';
import { PhotoAccessResult, OrderAccessDetails } from '../../types/authorization.types';

/**
 * Photo Download Authorization Service
 * 
 * Handles authorization logic for secure original photo downloads.
 * 
 * Business Rules:
 * - Customer can download original photo only if:
 *   1. Photo belongs to an event
 *   2. Customer has a PAID order that includes that photo (individual purchase)
 *      OR
 *   3. Customer has a PAID full-gallery order for that event
 * 
 * - Unauthorized users are rejected
 * - Photographers should not use this customer download flow
 */
class PhotoDownloadAuthorizationService {
  /**
   * Check if customer can access photo for download
   * 
   * @param customerId - Customer user ID
   * @param photoId - Photo ID to check access for
   * @returns Boolean indicating if customer has access
   */
  async canAccessPhoto(customerId: string, photoId: string): Promise<boolean> {
    const result = await this.getPhotoAccessDetails(customerId, photoId);
    return result.hasAccess;
  }

  /**
   * Get detailed photo access information
   * Useful for debugging and providing specific error messages
   * 
   * @param customerId - Customer user ID
   * @param photoId - Photo ID to check access for
   * @returns Detailed access result with reason
   */
  async getPhotoAccessDetails(customerId: string, photoId: string): Promise<PhotoAccessResult> {
    // Find paid order that includes this photo
    const order = await prisma.order.findFirst({
      where: {
        customerId,
        status: OrderStatus.PAID,
        items: {
          some: {
            OR: [
              { photoId }, // Direct photo purchase
              {
                // Full gallery purchase (photo field is null for gallery items)
                itemType: CartItemType.FULL_GALLERY,
                photo: null,
              },
            ],
          },
        },
      },
      include: {
        items: {
          include: {
            photo: true,
          },
        },
      },
    });

    if (!order) {
      return {
        hasAccess: false,
        reason: 'no_purchase',
      };
    }

    // Check if full gallery was purchased
    const hasFullGallery = order.items.some(
      (item) => item.itemType === CartItemType.FULL_GALLERY
    );

    if (hasFullGallery) {
      // Verify photo belongs to the event
      const photo = await prisma.photo.findFirst({
        where: {
          id: photoId,
          eventId: order.eventId,
        },
      });

      if (!photo) {
        return {
          hasAccess: false,
          reason: 'photo_not_in_event',
          orderId: order.id,
        };
      }

      return {
        hasAccess: true,
        orderId: order.id,
        accessType: 'full_gallery',
      };
    }

    // Check if specific photo was purchased
    const hasPhoto = order.items.some((item) => item.photoId === photoId);

    if (!hasPhoto) {
      return {
        hasAccess: false,
        reason: 'photo_not_purchased',
        orderId: order.id,
      };
    }

    return {
      hasAccess: true,
      orderId: order.id,
      accessType: 'individual_photo',
    };
  }

  /**
   * Get all orders that grant access to a specific photo
   * Useful for admin/debugging purposes
   * 
   * @param customerId - Customer user ID
   * @param photoId - Photo ID
   * @returns Array of order IDs that grant access
   */
  async getOrdersGrantingAccess(customerId: string, photoId: string): Promise<string[]> {
    // Get photo to find its event
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      select: { eventId: true },
    });

    if (!photo) {
      return [];
    }

    // Find all paid orders that include this photo or full gallery for the event
    const orders = await prisma.order.findMany({
      where: {
        customerId,
        status: OrderStatus.PAID,
        eventId: photo.eventId,
        items: {
          some: {
            OR: [
              { photoId }, // Direct photo purchase
              {
                itemType: CartItemType.FULL_GALLERY,
                photo: null,
              },
            ],
          },
        },
      },
      select: {
        id: true,
      },
    });

    return orders.map(order => order.id);
  }

  /**
   * Get order access details for a customer
   * Returns information about what the customer has purchased
   * 
   * @param customerId - Customer user ID
   * @param orderId - Order ID
   * @returns Order access details or null if not found
   */
  async getOrderAccessDetails(customerId: string, orderId: string): Promise<OrderAccessDetails | null> {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        customerId,
        status: OrderStatus.PAID,
      },
      include: {
        items: {
          include: {
            photo: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return null;
    }

    const hasFullGallery = order.items.some(
      (item) => item.itemType === CartItemType.FULL_GALLERY
    );

    const purchasedPhotoIds = order.items
      .filter((item) => item.photo)
      .map((item) => item.photo!.id);

    return {
      orderId: order.id,
      eventId: order.eventId,
      status: order.status,
      hasFullGallery,
      purchasedPhotoIds,
    };
  }

  /**
   * Check if customer has any paid orders
   * Useful for checking if customer is eligible for downloads
   * 
   * @param customerId - Customer user ID
   * @returns Boolean indicating if customer has any paid orders
   */
  async hasPaidOrders(customerId: string): Promise<boolean> {
    const count = await prisma.order.count({
      where: {
        customerId,
        status: OrderStatus.PAID,
      },
    });

    return count > 0;
  }

  /**
   * Get all photos customer can download from an event
   * 
   * @param customerId - Customer user ID
   * @param eventId - Event ID
   * @returns Array of photo IDs customer can download
   */
  async getDownloadablePhotosForEvent(customerId: string, eventId: string): Promise<string[]> {
    // Find paid orders for this event
    const orders = await prisma.order.findMany({
      where: {
        customerId,
        eventId,
        status: OrderStatus.PAID,
      },
      include: {
        items: {
          include: {
            photo: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    if (orders.length === 0) {
      return [];
    }

    // Check if any order has full gallery
    const hasFullGallery = orders.some(order =>
      order.items.some(item => item.itemType === CartItemType.FULL_GALLERY)
    );

    if (hasFullGallery) {
      // Return all photos from the event
      const photos = await prisma.photo.findMany({
        where: { eventId },
        select: { id: true },
      });
      return photos.map(photo => photo.id);
    }

    // Return only purchased photos
    const photoIds = new Set<string>();
    orders.forEach(order => {
      order.items.forEach(item => {
        if (item.photo) {
          photoIds.add(item.photo.id);
        }
      });
    });

    return Array.from(photoIds);
  }
}

// Export singleton instance
export const photoDownloadAuthorizationService = new PhotoDownloadAuthorizationService();
