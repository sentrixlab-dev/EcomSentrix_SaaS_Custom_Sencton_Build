export interface CompressedImageResult {
  dataUrl: string;
  fileName: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

export interface UploadedImageResult {
  url: string;
  fileName: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function estimateBase64Bytes(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return dataUrl.length;
  const b64 = dataUrl.slice(idx + 1);
  return Math.floor((b64.length * 3) / 4);
}

export async function compressImageFileToDataUrl(
  file: File,
  options?: { maxDimension?: number; quality?: number },
): Promise<CompressedImageResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Image compression is only available in the browser.');
  }

  const lowerName = file.name.toLowerCase();
  if (
    file.type === 'image/svg+xml' ||
    lowerName.endsWith('.svg') ||
    (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase()))
  ) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image (SVG is not supported).');
  }

  if (file.size <= 0 || file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error('Image file must be under 15 MB.');
  }

  const maxDim = Math.max(200, Math.min(2000, options?.maxDimension ?? 1200));
  const quality = Math.max(0.4, Math.min(0.95, options?.quality ?? 0.82));

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file.'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser Canvas 2D is unavailable.');
    }

    ctx.drawImage(img, 0, 0, dstW, dstH);

    let mimeType = 'image/webp';
    let dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      // Fallback for older Safari / non-WebP canvas encoders
      mimeType = 'image/jpeg';
      const jpegCanvas = document.createElement('canvas');
      jpegCanvas.width = dstW;
      jpegCanvas.height = dstH;
      const jCtx = jpegCanvas.getContext('2d');
      if (jCtx) {
        jCtx.fillStyle = '#ffffff';
        jCtx.fillRect(0, 0, dstW, dstH);
        jCtx.drawImage(img, 0, 0, dstW, dstH);
        dataUrl = jpegCanvas.toDataURL('image/jpeg', quality);
      } else {
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
    }

    const compressedBytes = estimateBase64Bytes(dataUrl);
    return {
      dataUrl,
      fileName: file.name,
      mimeType,
      originalBytes: file.size,
      compressedBytes,
      width: dstW,
      height: dstH,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadCompressedImageForTenant(params: {
  tenantId: string;
  file: File;
  bearerToken: string | null;
  maxDimension?: number;
  quality?: number;
}): Promise<UploadedImageResult> {
  const compressed = await compressImageFileToDataUrl(params.file, {
    maxDimension: params.maxDimension,
    quality: params.quality,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (params.bearerToken) {
    headers['Authorization'] = `Bearer ${params.bearerToken}`;
  }

  const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(params.tenantId)}/media/upload`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({
      dataUrl: compressed.dataUrl,
      fileName: compressed.fileName,
    }),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    url?: string;
    fileName?: string;
    mimeType?: string;
    bytes?: number;
    error?: string;
  };

  if (!resp.ok || !payload.url) {
    throw new Error(payload.error || 'Image upload failed. Please sign in again and retry.');
  }

  return {
    url: payload.url,
    fileName: payload.fileName || compressed.fileName,
    mimeType: payload.mimeType || compressed.mimeType,
    originalBytes: compressed.originalBytes,
    compressedBytes: payload.bytes ?? compressed.compressedBytes,
    width: compressed.width,
    height: compressed.height,
  };
}
