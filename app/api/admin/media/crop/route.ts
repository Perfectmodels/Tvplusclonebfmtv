import { NextRequest } from 'next/server';
import { z } from 'zod';
import sharp from 'sharp';
import { put } from '@vercel/blob';
import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { handleRoute, ok, created, ApiError } from '../../../../../lib/api/response';
import { parseJson } from '../../../../../lib/api/validate';
import { newsroom } from '../../../../../lib/admin-v2/lws';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  mediaId: z.string().uuid().optional(),
  sourceUrl: z.string().url().optional(),
  crop: z.object({
    x: z.number().min(0),
    y: z.number().min(0),
    width: z.number().min(10),
    height: z.number().min(10),
  }),
  rotation: z.number().int().min(0).max(270).default(0),
  name: z.string().trim().max(120).optional(),
});

export const POST = handleRoute(async (request: NextRequest) => {
  const { actor } = await requireV2Api('media.upload');
  const { mediaId, sourceUrl, crop, rotation, name } = parseJson(schema, await request.json());

  if (!sourceUrl && !mediaId) throw new ApiError('Média source ou URL requis.', 400, 'BAD_REQUEST');

  let mediaUrl: string;
  let mediaMimeType = 'image/webp';
  let mediaFileName = name ?? 'recadrage';

  if (sourceUrl) {
    mediaUrl = sourceUrl;
  } else {
    try {
      const result = await newsroom<{ items: any[] }>(
        { id: actor.id, permissions: actor.permissions },
        'media.list',
        { data: { id: mediaId, page: 1, pageSize: 1 } }
      );
      const media = result.items?.[0];
      if (!media) throw new ApiError('Média source introuvable.', 404, 'NOT_FOUND');
      mediaUrl = media.media_url || media.url || media.public_url || media.storage_path;
      mediaMimeType = media.mime_type || 'image/webp';
      mediaFileName = media.file_name || media.original_path || mediaFileName;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError('Média source introuvable.', 404, 'NOT_FOUND');
    }
  }

  if (!mediaUrl.startsWith('data:')) {
    const response = await fetch(mediaUrl);
    if (!response.ok) throw new ApiError('Téléchargement de l\'image impossible.', 500);
    const buffer = await response.arrayBuffer();
    mediaUrl = `data:${mediaMimeType};base64,${Buffer.from(buffer).toString('base64')}`;
  }

  const base64Match = mediaUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!base64Match) throw new ApiError('Format d\'image invalide.', 400);
  const [, mimeType, base64] = base64Match;
  const buffer = Buffer.from(base64, 'base64');

  const output = await sharp(buffer)
    .rotate(rotation)
    .extract({
      left: Math.round(crop.x),
      top: Math.round(crop.y),
      width: Math.round(crop.width),
      height: Math.round(crop.height),
    })
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .webp({ quality: 86, effort: 4 })
    .toBuffer();

  const fileName = (name ?? mediaFileName).replace(/[^a-zA-Z0-9._-]/g, '-').replace(/\.[^.]+$/, '') + '-1200x630.webp';
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) throw new ApiError('Stockage des médias non configuré.', 503, 'UNAVAILABLE');

  let blobUrl: string;
  try {
    const blob = await put('media/crops/' + fileName, output, {
      access: 'public',
      token: blobToken,
      contentType: 'image/webp',
      cacheControlMaxAge: 31_536_000,
    });
    blobUrl = blob.url;
  } catch {
    throw new ApiError('Envoi du recadrage impossible.', 503, 'UNAVAILABLE');
  }

  let data: any;
  try {
    const result = await newsroom<{ id: string; media_url: string }>(
      { id: actor.id, permissions: actor.permissions },
      'media.create',
      {
        data: {
          original_path: 'media/crops/' + fileName,
          media_url: blobUrl,
          alt_text: mediaFileName,
          caption: '',
          credit: '',
          mime_type: 'image/webp',
          size_bytes: output.byteLength,
          width_px: 1200,
          height_px: 630,
        }
      }
    );
    data = { id: result.id, public_url: result.media_url ?? blobUrl };
  } catch {
    data = { id: require('node:crypto').randomUUID(), public_url: blobUrl };
  }

  return created(data);
});
