export enum OrderStatus {
  PENDING = 'PENDING',
  CHECKOUT_CREATED = 'CHECKOUT_CREATED',
  PAID = 'PAID',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED'
}

export interface OrderItem {
  id: string;
  orderId: string;
  photoId?: string;
  photo?: {
    id: string;
    fileName: string;
    urlPreview: string;
    urlWatermark: string;
    width: number;
    height: number;
  };
  itemType: string;
  title: string;
  price: number;
}

export interface Order {
  id: string;
  customerId: string;
  eventId: string;
  event: {
    id: string;
    title: string;
    date: string;
  };
  status: OrderStatus;
  totalPrice: number;
  currency: string;
  items: OrderItem[];
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  createdAt: string;
  updatedAt: string;
}
