import api from './index';
import { Cart, AddToCartPayload } from '../types/cart';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const cartApi = {
  // Get customer's cart
  async getCart(): Promise<Cart> {
    const { data } = await api.get<ApiResponse<{ cart: Cart }>>('/cart');
    return data.data.cart;
  },

  // Add item to cart
  async addItem(payload: AddToCartPayload): Promise<Cart> {
    const { data } = await api.post<ApiResponse<{ cart: Cart; item: any }>>('/cart/items', payload);
    return data.data.cart;
  },

  // Remove item from cart
  async removeItem(itemId: string): Promise<void> {
    await api.delete(`/cart/items/${itemId}`);
  },

  // Clear entire cart
  async clearCart(): Promise<void> {
    await api.delete('/cart/clear');
  }
};
