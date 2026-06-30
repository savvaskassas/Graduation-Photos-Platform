import api from './axios';
import { ApiResponse, Event, CreateEventInput, UpdateEventInput } from '../types';

export const eventsApi = {
  createEvent: async (data: CreateEventInput): Promise<Event> => {
    const response = await api.post<ApiResponse<{ event: Event }>>('/events', data);
    return response.data.data!.event;
  },

  getMyEvents: async (): Promise<Event[]> => {
    const response = await api.get<ApiResponse<{ events: Event[] }>>('/events/my-events');
    return response.data.data!.events;
  },

  getEventById: async (id: string): Promise<Event> => {
    const response = await api.get<ApiResponse<{ event: Event }>>(`/events/${id}`);
    return response.data.data!.event;
  },

  updateEvent: async (id: string, data: UpdateEventInput): Promise<Event> => {
    const response = await api.put<ApiResponse<{ event: Event }>>(`/events/${id}`, data);
    return response.data.data!.event;
  },

  deleteEvent: async (id: string): Promise<void> => {
    await api.delete(`/events/${id}`);
  },
};
