import sharp from 'sharp';

// ─── Public option types ────────────────────────────────────────────

export interface PreviewOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface WatermarkProcessingOptions {
  text?: string;
  opacity?: number;
  fontSize?: number;
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface ImageMeta {
  width: number;
  height: number;
  format: string;
  size: number;
}

// ─── Service ────────────────────────────────────────────────────────

class ImageProcessingService {
  private readonly PREVIEW_MAX_WIDTH = 1200;
  private readonly PREVIEW_MAX_HEIGHT = 1200;
  private readonly JPEG_QUALITY = 85;

  /**
   * Extract image metadata (dimensions, format, byte-size).
   */
  async getMetadata(buffer: Buffer): Promise<ImageMeta> {
    const meta = await sharp(buffer).metadata();
    return {
      width: meta.width || 0,
      height: meta.height || 0,
      format: meta.format || 'unknown',
      size: buffer.length,
    };
  }

  /**
   * Create a resized preview image.
   * Output is always progressive JPEG for consistent CDN caching.
   */
  async createPreview(buffer: Buffer, options: PreviewOptions = {}): Promise<Buffer> {
    const {
      maxWidth = this.PREVIEW_MAX_WIDTH,
      maxHeight = this.PREVIEW_MAX_HEIGHT,
      quality = this.JPEG_QUALITY,
    } = options;

    return sharp(buffer)
      .resize(maxWidth, maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality, progressive: true })
      .toBuffer();
  }

  /**
   * Create a watermarked preview image.
   *
   * Pipeline:
   *   1. Resize to preview dimensions (default 1200 × 1200)
   *   2. Overlay a **tiled diagonal** watermark pattern
   *   3. Output progressive JPEG
   *
   * The tiled pattern makes cropping the watermark out impossible.
   */
  async createWatermarkedPreview(
    buffer: Buffer,
    options: WatermarkProcessingOptions = {},
  ): Promise<Buffer> {
    const {
      text = '© GRADUATION PHOTOS',
      opacity = 0.3,
      fontSize = 48,
      maxWidth = this.PREVIEW_MAX_WIDTH,
      maxHeight = this.PREVIEW_MAX_HEIGHT,
      quality = this.JPEG_QUALITY,
    } = options;

    // 1. Resize to preview dimensions
    const resized = await sharp(buffer)
      .resize(maxWidth, maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toBuffer();

    // 2. Read actual dimensions of the resized image
    const meta = await sharp(resized).metadata();
    const width = meta.width || maxWidth;
    const height = meta.height || maxHeight;

    // 3. Build the tiled diagonal watermark SVG
    const watermarkSvg = this.buildTiledWatermarkSvg(
      width,
      height,
      text,
      opacity,
      fontSize,
    );

    // 4. Composite watermark onto image and output JPEG
    return sharp(resized)
      .composite([{ input: Buffer.from(watermarkSvg), gravity: 'centre' }])
      .jpeg({ quality, progressive: true })
      .toBuffer();
  }

  // ─── Private helpers ────────────────────────────────────────────

  /**
   * Build an SVG with a tiled, rotated watermark that covers the
   * entire image.  Uses <pattern patternTransform="rotate(…)"> so the
   * browser (or sharp/librsvg) handles all tiling natively.
   */
  private buildTiledWatermarkSvg(
    width: number,
    height: number,
    text: string,
    opacity: number,
    fontSize: number,
  ): string {
    const safeText = this.escapeXml(text);

    // Tile width ≈ rendered text width + horizontal padding
    const tileWidth = Math.max(text.length * fontSize * 0.6 + 80, 300);
    // Row height — 3× font size gives comfortable vertical spacing
    const tileHeight = fontSize * 3;

    return [
      `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">`,
      `  <defs>`,
      `    <pattern id="wm" width="${tileWidth}" height="${tileHeight}"`,
      `             patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">`,
      `      <text x="${tileWidth / 2}" y="${tileHeight / 2}"`,
      `            text-anchor="middle" dominant-baseline="middle"`,
      `            font-family="Arial, Helvetica, sans-serif"`,
      `            font-size="${fontSize}" font-weight="bold"`,
      `            fill="white" fill-opacity="${opacity}">`,
      `        ${safeText}`,
      `      </text>`,
      `    </pattern>`,
      `  </defs>`,
      `  <rect width="100%" height="100%" fill="url(#wm)"/>`,
      `</svg>`,
    ].join('\n');
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export const imageProcessingService = new ImageProcessingService();
