import api from './axios';
import { ApiResponse } from '../types';

export interface CustomerFaceProfile {
  id: string;
  customerId: string;
  selfieUrl: string;
  confidence: number | null;
  processingStatus: 'PENDING' | 'PROCESSING' | 'PROCESSED' | 'FAILED';
  processingError: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Upload selfie for customer face profile
 */
export const uploadSelfie = async (
  file: File,
  onProgress?: (progress: number) => void
): Promise<CustomerFaceProfile> => {
  const formData = new FormData();
  formData.append('selfie', file);

  const response = await api.post<ApiResponse<CustomerFaceProfile>>(
    '/customer-face-profile/upload',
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

  const data = response.data.data as any;
  return data?.profile ?? data;
};

/**
 * Get current customer's face profile
 */
export const getMyProfile = async (): Promise<CustomerFaceProfile | null> => {
  try {
    const response = await api.get<ApiResponse<CustomerFaceProfile>>(
      '/customer-face-profile/me'
    );

    const data = response.data.data as any;
    return data?.profile ?? data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

/**
 * Delete current customer's face profile
 */
export const deleteMyProfile = async (): Promise<void> => {
  await api.delete('/customer-face-profile/me');
};

/**
 * Fetch the current customer's selfie image bytes (authenticated proxy).
 * Returns an object URL that can be used as an <img src>.
 */
export const fetchMySelfieObjectUrl = async (): Promise<string> => {
  const response = await api.get('/customer-face-profile/me/selfie', {
    responseType: 'blob',
    params: { t: Date.now() },
  });
  return URL.createObjectURL(response.data);
};
