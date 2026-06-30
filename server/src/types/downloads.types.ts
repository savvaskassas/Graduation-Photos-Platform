/**
 * Signed download URL response
 */
export interface SignedDownloadUrl {
  downloadUrl: string;
  expiresAt: Date;
  expiresIn: number; // seconds
}

/**
 * Download token with signed URL
 */
export interface DownloadTokenWithUrl {
  token: string;
  expiresAt: Date;
  signedUrl: string;
  photo: {
    id: string;
    fileName: string;
    fileSize: number;
    width: number | null;
    height: number | null;
  };
}
