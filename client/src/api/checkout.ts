import api from './index';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface CheckoutSession {
  sessionUrl: string;
  orderId: string;
}

interface SessionVerification {
  status: string;
  orderId: string;
  order: any;
}

export const checkoutApi = {
  // Create Stripe checkout session
  async createSession(): Promise<CheckoutSession> {
    const { data } = await api.post<ApiResponse<CheckoutSession>>('/checkout/session');
    return data.data;
  },

  // Verify session after payment
  async verifySession(sessionId: string): Promise<SessionVerification> {
    const { data } = await api.get<ApiResponse<SessionVerification>>(`/checkout/session/${sessionId}`);
    return data.data;
  }
};
