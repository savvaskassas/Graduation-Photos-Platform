import api from './index';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface SignedDownload {
  signedUrl: string;
  expiresAt: string;
  expiresIn: number;
}

interface DownloadablePhoto {
  id: string;
  fileName: string;
  urlPreview: string;
  width: number;
  height: number;
  fileSize?: number;
}

export const downloadsApi = {
  /**
   * Generate a short-lived CloudFront signed URL for an original photo.
   * Requires the customer to have a PAID order covering this photo.
   */
  async createDownloadLink(photoId: string): Promise<SignedDownload> {
    const { data } = await api.post<ApiResponse<SignedDownload>>(
      `/downloads/photo/${photoId}/signed-url`,
    );
    return data.data;
  },

  /**
   * Download the original photo via the backend proxy, which streams the file
   * with Content-Disposition: attachment so the browser saves it to disk.
   */
  async downloadPhotoFile(photoId: string): Promise<{ blob: Blob; fileName: string }> {
    const response = await api.get<Blob>(`/downloads/photo/${photoId}/file`, {
      responseType: 'blob',
    });
    // Extract filename from Content-Disposition header if present
    const disposition = response.headers['content-disposition'] as string | undefined;
    let fileName = `photo-${photoId}.jpg`;
    if (disposition) {
      const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)/i);
      if (match) fileName = decodeURIComponent(match[1]);
    }
    return { blob: response.data, fileName };
  },

  async getOrderDownloads(orderId: string): Promise<DownloadablePhoto[]> {
    const { data } = await api.get<ApiResponse<{ photos: DownloadablePhoto[] }>>(
      `/downloads/order/${orderId}`,
    );
    return data.data.photos;
  },
};
