import { createQueue } from './queue.config';

export interface PhotoProcessingJob {
  photoId: string;
  eventId: string;
  filePath: string;
}

export const photoProcessingQueue = createQueue<PhotoProcessingJob>('photo-processing');

export const addPhotoToProcessingQueue = async (data: PhotoProcessingJob): Promise<void> => {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Queue add timed out (Redis unavailable?)')), 5000)
  );
  await Promise.race([
    photoProcessingQueue.add(data, { priority: 1 }),
    timeout,
  ]);
};
