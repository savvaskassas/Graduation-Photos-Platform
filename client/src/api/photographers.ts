import axios from './axios';

export interface Photographer {
  id: string;
  fullName: string;
  displayName: string;
  studioName?: string;
  avatarUrl?: string;
  bio?: string;
  city?: string;
  totalEvents: number;
  createdAt: string;
}

export interface PhotographerEvent {
  id: string;
  title: string;
  university: string;
  department: string;
  date: string;
  location: string;
  description?: string;
  coverImageUrl?: string;
  photoCount: number;
  createdAt: string;
}

export interface GetPhotographersParams {
  search?: string;
  city?: string;
  page?: number;
  limit?: number;
}

export interface GetPhotographerEventsParams {
  search?: string;
  university?: string;
  department?: string;
  year?: number;
  page?: number;
  limit?: number;
}

export const photographersApi = {
  /**
   * Search/list photographers
   */
  async getPhotographers(params?: GetPhotographersParams) {
    const { data } = await axios.get('/photographers', { params });
    return data;
  },

  /**
   * Get photographer by ID
   */
  async getPhotographerById(photographerId: string): Promise<Photographer> {
    const { data } = await axios.get(`/photographers/${photographerId}`);
    return data;
  },

  /**
   * Get events for a photographer with filtering
   */
  async getPhotographerEvents(
    photographerId: string,
    params?: GetPhotographerEventsParams
  ) {
    const { data } = await axios.get(
      `/photographers/${photographerId}/events`,
      { params }
    );
    return data;
  },
};
