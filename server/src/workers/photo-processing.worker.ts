import 'dotenv/config';
import { photoProcessingQueue, PhotoProcessingJob } from '../queues/photo-processing.queue';
import { selfieProcessingQueue, SelfieProcessingJob } from '../queues/selfie-processing.queue';
import { photoPipelineService } from '../services/photo-pipeline.service';
import { selfiePipelineService } from '../services/selfie-pipeline.service';
import { rekognitionService } from '../services/aws/rekognition.service';

const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || '2', 10);

console.log('[WORKER] Photo Processing Worker starting...');

// ─── Health gate ─────────────────────────────────────────────────────
// Before accepting jobs, make a single Rekognition call so we fail fast
// if IAM permissions are missing. Non-blocking — we start regardless.
async function probeRekognition(): Promise<void> {
  try {
    const ok = await rekognitionService.healthCheck();
    if (ok) {
      console.log('[WORKER] AWS Rekognition reachable');
    } else {
      console.warn('[WORKER] AWS Rekognition health check failed — jobs may fail');
    }
  } catch (err: any) {
    console.warn(`[WORKER] Rekognition probe error: ${err.message}`);
  }
}

probeRekognition().then(() => {
  // ─── Photo pipeline processor ─────────────────────────────────────
  // Each job runs the FULL pipeline: preview → watermark → face detection
  photoProcessingQueue.process(CONCURRENCY, async (job) => {
    const { photoId, eventId } = job.data as PhotoProcessingJob;
    const attempt = job.attemptsMade + 1;

    console.log(
      `[WORKER] Processing photo=${photoId} event=${eventId} attempt=${attempt}`,
    );

    try {
      await photoPipelineService.processPhoto(photoId);
      console.log(`[WORKER] OK photo=${photoId}`);
    } catch (error: any) {
      console.error(
        `[WORKER] FAIL photo=${photoId} attempt=${attempt}: ${error.message}`,
      );
      throw error; // triggers Bull retry
    }
  });

  // ─── Selfie pipeline processor ────────────────────────────────────
  // Each job validates face, extracts embedding, updates profile
  selfieProcessingQueue.process(CONCURRENCY, async (job) => {
    const { profileId, customerId } = job.data as SelfieProcessingJob;
    const attempt = job.attemptsMade + 1;

    console.log(
      `[WORKER] Processing selfie profile=${profileId} customer=${customerId} attempt=${attempt}`,
    );

    try {
      await selfiePipelineService.processSelfie(profileId);
      console.log(`[WORKER] OK selfie profile=${profileId}`);
    } catch (error: any) {
      console.error(
        `[WORKER] FAIL selfie profile=${profileId} attempt=${attempt}: ${error.message}`,
      );
      throw error; // triggers Bull retry
    }
  });

  console.log(`[WORKER] Ready (concurrency=${CONCURRENCY})`);
});

// ─── Queue event logging ────────────────────────────────────────────
for (const [name, queue] of Object.entries({
  photo: photoProcessingQueue,
  selfie: selfieProcessingQueue,
})) {
  queue.on('completed', (job) => {
    console.log(`[WORKER] ${name} job ${job.id} completed`);
  });

  queue.on('failed', (job, err) => {
    console.error(`[WORKER] ${name} job ${job?.id} failed: ${err.message}`);
  });

  queue.on('error', (error) => {
    console.error(`[WORKER] ${name} queue error: ${error.message}`);
  });
}

// ─── Graceful shutdown ──────────────────────────────────────────────
async function shutdown(signal: string) {
  console.log(`[WORKER] ${signal} received — shutting down`);
  await Promise.all([
    photoProcessingQueue.close(),
    selfieProcessingQueue.close(),
  ]);
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
