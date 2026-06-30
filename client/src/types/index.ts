export type UserRole = 'photographer' | 'customer' | 'admin';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  profileImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
}

export interface Event {
  id: string;
  title: string;
  university: string;
  department: string;
  date: string;
  location: string;
  description: string | null;
  coverImageUrl: string | null;
  photographerId: string;
  singlePhotoPrice: number;
  fivePhotoPackPrice: number | null;
  fullGalleryPrice: number | null;
  currency: string;
  createdAt: string;
  updatedAt: string;
  photographer?: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface UpdatePricingInput {
  singlePhotoPrice: number;
  fivePhotoPackPrice?: number | null;
  fullGalleryPrice?: number | null;
  currency?: string;
}

export interface CreateEventInput {
  title: string;
  university: string;
  department: string;
  date: string;
  location: string;
  description?: string;
  coverImageUrl?: string;
}

export interface UpdateEventInput {
  title?: string;
  university?: string;
  department?: string;
  date?: string;
  location?: string;
  description?: string;
  coverImageUrl?: string;
}
