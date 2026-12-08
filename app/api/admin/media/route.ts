import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { put } from '@vercel/blob';
import { requireV2Api } from '../../../../lib/auth/v2-admin';
import { handleRoute, ok, created, ApiError } from '../../../../lib/api/response';
import { sanitizeString, isValidFileType } from '../../../../lib/security';
import { newsroom, usesLwsCatalog } from '../../../../lib/admin-v2/lws';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4'];
const MAX_BYTES = 20 * 1024 * 1024;
const IMAGE_MAX_BYTES = 1024 * 1024;

export const GET = handleRoute(async (request: NextRequest) => {
  await requireV2Api('media.upload');
  const q = sanitizeString(request.nextUrl.searchParams.get('q') ?? '', 100);
  if (usesLwsCatalog()) {
    return ok({ items: [], total: 0 });
  }
  try {
    const result = await newsroom<{ items: any[]; total: number }>(
      { id: 'system', permissions: [] } as any,
      'media.list',
      { data: { q, page: 1, pageSize: 100 } }
    );
    return ok({ items: result.items ?? [], total: result.total ?? 0 });
  } catch {
    return ok({ items: [], total: 0 });
  }
});

export const POST = handleRoute(async (request: NextRequest) => {
  const { actor } = await requireV2Api('media.upload');
  const form = await request.formData();
  const file = form.get('file');

  if (!(file instanceof File)) throw new ApiError('Aucun fichier reçu.', 400);
  if (!ALLOWED.includes(file.type)) throw new ApiError('Format non autorisé. Utilisez JPG, PNG, WebP, GIF ou MP4.', 400);
  if (file.size > MAX_BYTES) throw new ApiError('Le fichier dépasse 20 Mo.', 400);

  if (!isValidFileType(file.name, ALLOWED)) {
    throw new ApiError('Extension de fichier non compatible avec le type MIME.', 400);
  }

  let processed: Buffer | null = null;
  let mimeType = file.type;
  let width: number | null = null;
  let height: number | null = null;

  if (file.type.startsWith('image/')) {
    try {
      const bytes = Buffer.from(await file.arrayBuffer());
      const metadata = await sharp(bytes, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' }).metadata();
      width = metadata.width ?? null;
      height = metadata.height ?? null;
      if (!metadata.format || !['jpeg', 'png', 'webp', 'avif', 'gif', 'tiff', 'heif', 'bmp'].includes(metadata.format))
        throw new Error('Invalid image');
      for (const quality of [82, 70, 58, 45]) {
        const output = await sharp(bytes, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' })
          .rotate().resize(1200, 630, { fit: 'cover', position: 'attention' })
          .webp({ quality, effort: 4 }).toBuffer();
        if (output.length <= IMAGE_MAX_BYTES) { processed = output; mimeType = 'image/webp'; break; }
      }
    } catch { throw new ApiError('Image illisible ou format non compatible.', 400); }
    if (!processed) throw new ApiError('Image trop volumineuse après optimisation (1 Mo maximum).', 400);
  } else {
    processed = Buffer.from(await file.arrayBuffer());
  }

  const safeFileName = sanitizeString(file.name, 120);
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) throw new ApiError('Stockage des médias non configuré (BLOB_READ_WRITE_TOKEN manquant).', 503, 'UNAVAILABLE');

  const fileName = 'media/' + randomUUID() + '.' + (mimeType === 'image/webp' ? 'webp' : 'mp4');
  let blobUrl: string;
  try {
    const blob = await put(fileName, processed, {
      access: 'public',
      token: blobToken,
      contentType: mimeType,
      cacheControlMaxAge: 31_536_000,
    });
    blobUrl = blob.url;
  } catch {
    throw new ApiError('Envoi vers le stockage des médias impossible.', 503, 'UNAVAILABLE');
  }

  let data: any;
  try {
    const result = await newsroom<{ id: string; media_url: string }>(
      { id: actor.id, permissions: actor.permissions },
      'media.create',
      {
        data: {
          original_path: fileName,
          media_url: blobUrl,
          alt_text: safeFileName,
          caption: '',
          credit: '',
          mime_type: mimeType,
          size_bytes: processed.length,
          width_px: width,
          height_px: height,
        }
      }
    );
    data = { id: result.id, public_url: result.media_url ?? blobUrl };
  } catch {
    data = { id: randomUUID(), public_url: blobUrl };
  }

  return created(data);
});
