import axios from './axios';

export interface PublicEvent {
  id: string;
  title: string;
  university: string;
  department: string;
  date: string;
  location: string;
  description?: string;
  coverImageUrl?: string;
  photographer: {
    id: string;
    name: string;
    studioName?: string;
    avatarUrl?: string;
  };
  photoCount: number;
  pricing: {
    singlePhotoPrice: number;
    fivePhotoPackPrice?: number;
    fullGalleryPrice?: number;
    currency: string;
  };
  createdAt: string;
}

export interface PreviewPhoto {
  id: string;
  previewUrl?: string;
  watermarkUrl?: string;
  fileName: string;
  width?: number;
  height?: number;
}

export interface EventMatch {
  id: string;
  photo: {
    id: string;
    previewUrl?: string;
    watermarkUrl?: string;
    fileName: string;
    width?: number;
    height?: number;
  };
  event: {
    id: string;
    title: string;
    university: string;
    department: string;
    date: string;
  };
  similarityScore: number;
  face: {
    confidence: number;
  };
  createdAt: string;
}

export const publicEventsApi = {
  /**
   * Get public event details
   */
  async getPublicEvent(eventId: string): Promise<PublicEvent> {
    const { data } = await axios.get(`/events/public/${eventId}`);
    return data;
  },

  /**
   * Get preview photos for an event
   */
  async getEventPreviewPhotos(eventId: string, limit: number = 12) {
    const { data } = await axios.get(`/events/public/${eventId}/photos`, {
      params: { limit },
    });
    return data.photos as PreviewPhoto[];
  },

  /**
   * Trigger face matching for customer within this event
   */
  async scanEvent(eventId: string) {
    const { data } = await axios.post(`/events/${eventId}/scan`);
    return data;
  },

  /**
   * Get customer's matches for this event
   */
  async getEventMatches(eventId: string) {
    const { data } = await axios.get(`/events/${eventId}/my-matches`);
    return data.matches as EventMatch[];
  },
};
