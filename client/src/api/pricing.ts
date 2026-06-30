import api from './axios';
import { ApiResponse, Event, UpdatePricingInput } from '../types';

export interface EventPricing {
  id: string;
  singlePhotoPrice: number;
  fivePhotoPackPrice: number | null;
  fullGalleryPrice: number | null;
  currency: string;
}

export const pricingApi = {
  getEventPricing: async (eventId: string): Promise<EventPricing> => {
    const response = await api.get<ApiResponse<{ pricing: EventPricing }>>(`/events/${eventId}/pricing`);
    const pricing = response.data.data!.pricing;
    return {
      ...pricing,
      singlePhotoPrice: Number(pricing.singlePhotoPrice),
      fivePhotoPackPrice: pricing.fivePhotoPackPrice != null ? Number(pricing.fivePhotoPackPrice) : null,
      fullGalleryPrice: pricing.fullGalleryPrice != null ? Number(pricing.fullGalleryPrice) : null,
    };
  },

  updateEventPricing: async (eventId: string, data: UpdatePricingInput): Promise<Event> => {
    const response = await api.put<ApiResponse<{ event: Event }>>(`/events/${eventId}/pricing`, data);
    return response.data.data!.event;
  },
};
