import api from './axios';
import { ApiResponse } from '../types';

export interface Photo {
  id: string;
  eventId: string;
  uploaderId: string;
  originalS3Key: string;
  previewS3Key: string | null;
  watermarkS3Key: string | null;
  previewUrl: string;
  watermarkUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width: number;
  height: number;
  processingStatus: 'PENDING' | 'UPLOADED' | 'PROCESSING' | 'WATERMARKED' | 'PROCESSED' | 'FAILED';
  uploadedAt: string;
  createdAt: string;
  updatedAt: string;
  processedAt?: string;
  faceDetections?: FaceDetection[];
  _count?: {
    faces: number;
  };
}

export interface FaceDetection {
  id: string;
  photoId: string;
  faceIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  embeddingVector: number[];
}

/**
 * Upload photos for an event
 */
export const uploadPhotos = async (
  eventId: string,
  files: File[],
  onProgress?: (progress: number) => void
): Promise<Photo[]> => {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append('photos', file);
  });

  const response = await api.post<ApiResponse<{ photos: Photo[] }>>(
    `/photos/upload/${eventId}`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentage = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(percentage);
        }
      },
    }
  );

  return response.data.data!.photos;
};

/**
 * Get all photos for an event
 */
export const getEventPhotos = async (eventId: string): Promise<Photo[]> => {
  const response = await api.get<ApiResponse<{ photos: Photo[] }>>(
    `/photos/event/${eventId}`
  );

  return response.data.data!.photos;
};

/**
 * Get a single photo by ID
 */
export const getPhotoById = async (photoId: string): Promise<Photo> => {
  const response = await api.get<ApiResponse<{ photo: Photo }>>(
    `/photos/${photoId}`
  );

  return response.data.data!.photo;
};

/**
 * Poll processing status for a batch of photos
 */
export const getProcessingStatus = async (
  photoIds: string[]
): Promise<
  {
    id: string;
    processingStatus: Photo['processingStatus'];
    processingError: string | null;
    processedAt: string | null;
    previewUrl: string | null;
    watermarkUrl: string | null;
    faceCount: number;
  }[]
> => {
  const response = await api.post<
    ApiResponse<{ statuses: any[] }>
  >('/photos/processing-status', { photoIds });
  return response.data.data!.statuses;
};

/**
 * Delete a photo
 */
export const deletePhoto = async (photoId: string): Promise<void> => {
  await api.delete(`/photos/${photoId}`);
};
