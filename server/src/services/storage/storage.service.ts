export interface UploadFileOptions {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  directory: string;
}

export interface UploadFileResult {
  filePath: string;
  fileName: string;
  fileSize: number;
  url: string;
}

export interface ImageMetadata {
  width: number;
  height: number;
  format: string;
  size: number;
}

export interface WatermarkOptions {
  text?: string;
  opacity?: number;
  fontSize?: number;
}

export abstract class StorageService {
  abstract uploadFile(options: UploadFileOptions): Promise<UploadFileResult>;
  abstract deleteFile(filePath: string): Promise<void>;
  abstract getFileUrl(filePath: string): string;
  abstract fileExists(filePath: string): Promise<boolean>;
  abstract getImageMetadata(buffer: Buffer): Promise<ImageMetadata>;
  abstract createPreview(buffer: Buffer, maxWidth?: number, maxHeight?: number): Promise<Buffer>;
  abstract createWatermarkedPreview(
    buffer: Buffer,
    options?: WatermarkOptions
  ): Promise<Buffer>;
}
