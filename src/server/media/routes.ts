import express from 'express';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import type { ResolvedFraudActor } from '../fraud/routes';

const MAX_DECODED_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded binary max
const TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{2,80}$/;
const SAFE_UPLOAD_FILE_PATTERN = /^[a-zA-Z0-9_-]{2,120}\.(webp|jpg|jpeg|png|gif)$/i;

function getUploadsRoot(): string {
  return join(process.cwd(), '.data', 'uploads');
}

function detectImageBinaryFormat(
  buf: Buffer,
): { ext: 'webp' | 'jpg' | 'png' | 'gif'; mimeType: string } | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }

  // GIF87a / GIF89a
  const hdr6 = buf.subarray(0, 6).toString('ascii');
  if (hdr6 === 'GIF87a' || hdr6 === 'GIF89a') {
    return { ext: 'gif', mimeType: 'image/gif' };
  }

  return null;
}

function extToContentType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'application/octet-stream';
}

export function registerUploadsStaticRoute(app: express.Express): void {
  app.get('/uploads/:tenantId/:fileName', (req, res) => {
    const tenantId = String(req.params.tenantId || '').trim();
    const fileName = String(req.params.fileName || '').trim();

    if (!TENANT_ID_PATTERN.test(tenantId) || !SAFE_UPLOAD_FILE_PATTERN.test(fileName)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    const uploadsRoot = resolve(getUploadsRoot());
    const candidatePath = resolve(join(uploadsRoot, tenantId, fileName));
    if (!candidatePath.startsWith(uploadsRoot + sep)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    if (!existsSync(candidatePath)) {
      res.status(404).json({ error: 'Uploaded image not found.' });
      return;
    }

    try {
      const content = readFileSync(candidatePath);
      res.setHeader('Content-Type', extToContentType(fileName));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.status(200).send(content);
    } catch {
      res.status(500).json({ error: 'Unable to read image file.' });
    }
  });
}

export function createMediaApiRouter(deps: {
  resolveAuthenticatedActor: (req: express.Request) => Promise<ResolvedFraudActor | null>;
}): express.Router {
  const router = express.Router();

  router.post('/merchant/stores/:storeId/media/upload', async (req, res) => {
    const actor = await deps.resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required to upload store media.' });
      return;
    }

    const storeId = String(req.params['storeId'] || '').trim();
    if (!TENANT_ID_PATTERN.test(storeId)) {
      res.status(400).json({ error: 'Invalid store ID format.' });
      return;
    }

    const authorized = await actor.authorizeTenant(storeId);
    if (!authorized) {
      res.status(403).json({ error: 'You do not have permission to upload media for this store.' });
      return;
    }

    const body = (req.body ?? {}) as { dataUrl?: unknown; fileName?: unknown };
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const match = /^data:image\/(webp|jpeg|jpg|png|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match) {
      res.status(400).json({
        error: 'Only base64 raster images (WebP, JPEG, PNG, GIF) are allowed. SVG files are not supported.',
      });
      return;
    }

    const binary = Buffer.from(match[2], 'base64');
    if (binary.length === 0 || binary.length > MAX_DECODED_IMAGE_BYTES) {
      res.status(400).json({
        error: 'Image size must be between 1 byte and 4 MB after compression.',
      });
      return;
    }

    const detected = detectImageBinaryFormat(binary);
    if (!detected) {
      res.status(400).json({
        error: 'Invalid or corrupted binary image header. Only WebP, JPEG, PNG, or GIF are accepted.',
      });
      return;
    }

    const rawName = typeof body.fileName === 'string' ? body.fileName.trim() : 'image';
    const safeStem =
      rawName
        .replace(/\.[^/.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'asset';

    const finalFileName = `${safeStem}_${Date.now()}_${randomBytes(3).toString('hex')}.${detected.ext}`;
    const tenantUploadDir = join(getUploadsRoot(), storeId);
    if (!existsSync(tenantUploadDir)) {
      mkdirSync(tenantUploadDir, { recursive: true });
    }
    const targetPath = join(tenantUploadDir, finalFileName);
    writeFileSync(targetPath, binary, { mode: 0o644 });

    res.status(201).json({
      url: `/uploads/${storeId}/${finalFileName}`,
      fileName: finalFileName,
      mimeType: detected.mimeType,
      bytes: binary.length,
    });
  });

  return router;
}
