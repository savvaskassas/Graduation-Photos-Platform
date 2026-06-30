import api from './index';
import { Order } from '../types/order';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const ordersApi = {
  // Get all customer orders
  async getOrders(): Promise<Order[]> {
    const { data } = await api.get<ApiResponse<{ orders: Order[] }>>('/orders');
    return data.data.orders;
  },

  // Get single order by ID
  async getOrder(orderId: string): Promise<Order> {
    const { data } = await api.get<ApiResponse<{ order: Order }>>(`/orders/${orderId}`);
    return data.data.order;
  },

  // Create a new order from the current cart (returns PENDING order).
  async createOrder(): Promise<Order> {
    const { data } = await api.post<ApiResponse<{ order: Order }>>('/orders');
    return data.data.order;
  },

  // Simulate payment (mock). Transitions the order to PAID on success.
  async payOrder(orderId: string): Promise<Order> {
    const { data } = await api.post<ApiResponse<{ order: Order }>>(`/orders/${orderId}/pay`);
    return data.data.order;
  },
};
