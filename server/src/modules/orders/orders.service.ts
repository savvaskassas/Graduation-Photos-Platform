import { PrismaClient, OrderStatus, CartItemType } from '@prisma/client';
import { transformPhotoUrls } from '../../utils/photo-urls';

const prisma = new PrismaClient();

/** Attach CloudFront URLs to the `photo` relation of every order item. */
function decorateOrder<T extends { items: any[] } | null>(order: T): T {
  if (!order) return order;
  return {
    ...order,
    items: order.items.map((it: any) => ({
      ...it,
      photo: it.photo ? transformPhotoUrls(it.photo) : null,
    })),
  } as T;
}

class OrdersService {
  /**
   * Create order from cart
   */
  async createOrderFromCart(customerId: string) {
    // Get customer's cart
    const cart = await prisma.cart.findFirst({
      where: { customerId },
      include: {
        items: {
          include: {
            photo: true,
          },
        },
        event: true,
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new Error('Cart is empty');
    }

    // Calculate total
    const totalPrice = cart.items.reduce((sum, item) => {
      return sum + parseFloat(item.unitPrice.toString()) * item.quantity;
    }, 0);

    // Create order
    const order = await prisma.order.create({
      data: {
        customerId,
        eventId: cart.eventId,
        status: OrderStatus.PENDING,
        totalPrice,
        currency: cart.event.currency,
        items: {
          create: cart.items.map((item) => ({
            photoId: item.photoId,
            itemType: item.itemType,
            title: item.itemType === 'FULL_GALLERY'
              ? `${cart.event.title} - Full Gallery`
              : `${cart.event.title} - ${item.photo?.fileName || 'Photo'}`,
            price: parseFloat(item.unitPrice.toString()),
          })),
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
            university: true,
            department: true,
            date: true,
          },
        },
      },
    });

    return decorateOrder(order);
  }

  /**
   * Get all orders for customer
   */
  async getCustomerOrders(customerId: string) {
    const orders = await prisma.order.findMany({
      where: { customerId },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            university: true,
            department: true,
            date: true,
          },
        },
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
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return orders.map((o) => decorateOrder(o));
  }

  /**
   * Get single order
   */
  async getOrder(orderId: string, customerId: string) {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        customerId,
      },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            university: true,
            department: true,
            date: true,
          },
        },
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
      },
    });

    if (!order) {
      throw new Error('Order not found');
    }

    return decorateOrder(order);
  }

  /**
   * Update order status
   */
  async updateOrderStatus(orderId: string, status: OrderStatus) {
    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status },
    });

    return order;
  }
}

export const ordersService = new OrdersService();
