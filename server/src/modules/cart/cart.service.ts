import { PrismaClient, CartItemType } from '@prisma/client';
import { AddToCartInput } from './cart.validation';
import { transformPhotoUrls } from '../../utils/photo-urls';

const prisma = new PrismaClient();

/** Attach CloudFront URLs to a cart's items (idempotent; accepts null). */
function decorateCart<T extends { items: any[] } | null>(cart: T): T {
  if (!cart) return cart;
  return {
    ...cart,
    items: cart.items.map((it: any) => ({
      ...it,
      photo: it.photo ? transformPhotoUrls(it.photo) : null,
    })),
  } as T;
}

class CartService {
  /**
   * Get or create cart for customer and event
   */
  private async getOrCreateCart(customerId: string, eventId: string) {
    let cart = await prisma.cart.findUnique({
      where: {
        customerId_eventId: {
          customerId,
          eventId,
        },
      },
      include: {
        items: {
          include: {
            photo: {
              select: {
                id: true,
                fileName: true,
                previewS3Key: true,
                watermarkS3Key: true,
              },
            },
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            date: true,
            singlePhotoPrice:true,
            currency: true,
          },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: {
          customerId,
          eventId,
        },
        include: {
          items: {
            include: {
              photo: {
                select: {
                  id: true,
                  fileName: true,
                  previewS3Key: true,
                  watermarkS3Key: true,
                },
              },
            },
          },
          event: {
            select: {
              id: true,
              title: true,
              date: true,
              singlePhotoPrice: true,
              currency: true,
            },
          },
        },
      });
    }

    return cart;
  }

  /**
   * Add item to cart
   */
  async addItem(customerId: string, data: AddToCartInput) {
    const { photoId, itemType, eventId } = data;

    // Validate item type and photo ID match
    if (itemType === 'PHOTO' && !photoId) {
      throw new Error('Photo ID required for PHOTO item type');
    }

    if (itemType === 'FULL_GALLERY' && photoId) {
      throw new Error('Photo ID not allowed for FULL_GALLERY item type');
    }

    // Get event pricing
    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new Error('Event not found');
    }

    // If customer tries to add from different event, clear old cart
    const existingCart = await prisma.cart.findFirst({
      where: {
        customerId,
        NOT: { eventId },
      },
    });

    if (existingCart) {
      // Clear old cart from different event
      await prisma.cartItem.deleteMany({
        where: { cartId: existingCart.id },
      });
      await prisma.cart.delete({
        where: { id: existingCart.id },
      });
    }

    // Get or create cart for this event
    const cart = await this.getOrCreateCart(customerId, eventId);

    // Check if item already exists in cart
    const existingItem = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        photoId: photoId || null,
        itemType: itemType as CartItemType,
      },
    });

    if (existingItem) {
      throw new Error('Item already in cart');
    }

    // Determine price
    let unitPrice: number;
    if (itemType === 'FULL_GALLERY') {
      if (!event.fullGalleryPrice) {
        throw new Error('Full gallery option not available for this event');
      }
      unitPrice = parseFloat(event.fullGalleryPrice.toString());
    } else {
      unitPrice = parseFloat(event.singlePhotoPrice.toString());
    }

    // Add item to cart
    const cartItem = await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        photoId: photoId || null,
        itemType: itemType as CartItemType,
        quantity: 1,
        unitPrice,
      },
      include: {
        photo: {
          select: {
            id: true,
            fileName: true,
            previewS3Key: true,
            watermarkS3Key: true,
          },
        },
      },
    });

    return { cart: await this.getCart(customerId), item: cartItem };
  }

  /**
   * Get customer's cart
   */
  async getCart(customerId: string) {
    const cart = await prisma.cart.findFirst({
      where: { customerId },
      include: {
        items: {
          include: {
            photo: {
              select: {
                id: true,
                fileName: true,
                previewS3Key: true,
                watermarkS3Key: true,
              },
            },
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            date: true,
            singlePhotoPrice: true,
            fivePhotoPackPrice: true,
            fullGalleryPrice: true,
            currency: true,
          },
        },
      },
    });

    if (!cart) {
      return null;
    }

    // Calculate total
    const total = cart.items.reduce((sum, item) => {
      return sum + parseFloat(item.unitPrice.toString()) * item.quantity;
    }, 0);

    return {
      ...decorateCart(cart),
      total,
    };
  }

  /**
   * Remove item from cart
   */
  async removeItem(customerId: string, itemId: string) {
    // Find item and verify ownership
    const item = await prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cart: { customerId },
      },
    });

    if (!item) {
      throw new Error('Cart item not found');
    }

    await prisma.cartItem.delete({
      where: { id: itemId },
    });

    return this.getCart(customerId);
  }

  /**
   * Clear cart
   */
  async clearCart(customerId: string) {
    const cart = await prisma.cart.findFirst({
      where: { customerId },
    });

    if (cart) {
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
    }

    return { success: true };
  }
}

export const cartService = new CartService();
