export interface Match {
  id: string;
  customerId: string;
  eventId: string;
  photoId: string;
  faceDetectionId: string;
  similarityScore: number;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
  photo: {
    id: string;
    urlPreview: string | null;
    urlWatermark: string | null;
    fileName: string;
    width: number | null;
    height: number | null;
  };
  event: {
    id: string;
    title: string;
    date: string;
    university: string;
    department: string;
  };
  faceDetection: {
    boundingBoxX: number;
    boundingBoxY: number;
    boundingBoxWidth: number;
    boundingBoxHeight: number;
    confidence: number;
  };
}

export interface MatchingResult {
  eventId: string;
  matchCount: number;
  matches: Array<{
    photoId: string;
    faceDetectionId: string;
    similarityScore: number;
    photo: {
      id: string;
      urlPreview: string | null;
      urlWatermark: string | null;
      fileName: string;
      eventId: string;
    };
  }>;
}
