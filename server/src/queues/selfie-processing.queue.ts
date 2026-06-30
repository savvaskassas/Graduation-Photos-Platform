import { createQueue } from './queue.config';

export interface SelfieProcessingJob {
  customerId: string;
  selfieS3Key: string;
  profileId: string;
}

export const selfieProcessingQueue = createQueue<SelfieProcessingJob>('selfie-processing');

export const addSelfieToProcessingQueue = async (data: SelfieProcessingJob): Promise<void> => {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Queue add timed out (Redis unavailable?)')), 5000)
  );
  await Promise.race([
    selfieProcessingQueue.add(data, { priority: 2 }),
    timeout,
  ]);
};
