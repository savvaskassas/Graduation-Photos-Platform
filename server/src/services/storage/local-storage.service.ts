import path from 'path';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import {
  StorageService,
  UploadFileOptions,
  UploadFileResult,
  ImageMetadata,
  WatermarkOptions,
} from './storage.service';
import { imageProcessingService } from '../image-processing.service';

export class LocalStorageService extends StorageService {
  private uploadDir: string;
  private baseUrl: string;

  constructor(uploadDir: string = 'uploads', baseUrl: string = 'http://localhost:5000') {
    super();
    this.uploadDir = uploadDir;
    this.baseUrl = baseUrl;
  }

  async uploadFile(options: UploadFileOptions): Promise<UploadFileResult> {
    const { buffer, fileName, directory } = options;

    // Create full directory path
    const fullDir = path.join(this.uploadDir, directory);
    await this.ensureDirectoryExists(fullDir);

    // Create full file path
    const filePath = path.join(directory, fileName);
    const fullPath = path.join(this.uploadDir, filePath);

    // Write file
    await fs.writeFile(fullPath, buffer);

    // Get file size
    const stats = await fs.stat(fullPath);

    return {
      filePath,
      fileName,
      fileSize: stats.size,
      url: this.getFileUrl(filePath),
    };
  }

  async deleteFile(filePath: string): Promise<void> {
    const fullPath = path.join(this.uploadDir, filePath);
    try {
      await fs.unlink(fullPath);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      // File doesn't exist, ignore
    }
  }

  getFileUrl(filePath: string): string {
    return `${this.baseUrl}/uploads/${filePath.replace(/\\/g, '/')}`;
  }

  async fileExists(filePath: string): Promise<boolean> {
    const fullPath = path.join(this.uploadDir, filePath);
    return existsSync(fullPath);
  }

  async getImageMetadata(buffer: Buffer): Promise<ImageMetadata> {
    return imageProcessingService.getMetadata(buffer);
  }

  async createPreview(
    buffer: Buffer,
    maxWidth: number = 800,
    maxHeight: number = 800
  ): Promise<Buffer> {
    return imageProcessingService.createPreview(buffer, { maxWidth, maxHeight });
  }

  async createWatermarkedPreview(
    buffer: Buffer,
    options: WatermarkOptions = {}
  ): Promise<Buffer> {
    return imageProcessingService.createWatermarkedPreview(buffer, {
      text: options.text,
      opacity: options.opacity,
      fontSize: options.fontSize,
      maxWidth: 800,
      maxHeight: 800,
    });
  }

  private async ensureDirectoryExists(dir: string): Promise<void> {
    try {
      await fs.access(dir);
    } catch {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  getFullPath(filePath: string): string {
    return path.join(this.uploadDir, filePath);
  }
}
