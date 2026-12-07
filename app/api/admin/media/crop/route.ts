import { NextRequest } from 'next/server';
import { z } from 'zod';
import sharp from 'sharp';
import { requireApiPermission, logAction } from '../../../../../lib/auth/api';
import { PERMISSIONS } from '../../../../../lib/auth/permissions';
import { getServerSupabase } from '../../../../../lib/supabase/server';
import { handleRoute, ok, created, ApiError } from '../../../../../lib/api/response';
import { parseJson } from '../../../../../lib/api/validate';
import { usesLwsCatalog, newsroom } from '../../../../../lib/admin-v2/lws';

export const dynamic = 'force-dynamic';

const schema = z.object({
  mediaId: z.string().uuid(),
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
  const actor = await requireApiPermission(PERMISSIONS.MEDIA_UPLOAD);
  const { mediaId, crop, rotation, name } = parseJson(schema, await request.json());

  let mediaUrl: string;
  let mediaMimeType: string;
  let mediaFileName: string;

  if (usesLwsCatalog()) {
    // Fetch media from LWS
    const result = await newsroom<{ media: { id: string; media_url: string; mime_type: string; original_path: string } }>(actor, 'lookups', {
      ids: { categories: [], media: [mediaId] },
    });
    const media = result.media.find((m) => m.id === mediaId);
    if (!media) throw new ApiError('Média source introuvable.', 404, 'NOT_FOUND');
    mediaUrl = media.media_url;
    mediaMimeType = media.mime_type;
    mediaFileName = media.original_path;
  } else {
    const db = getServerSupabase();
    const { data: media, error: findError } = await db.from('media').select('*').eq('id', mediaId).maybeSingle();
    if (findError || !media) throw new ApiError('Média source introuvable.', 404, 'NOT_FOUND');
    if (!media.mime_type.startsWith('image/')) throw new ApiError('Seules les images peuvent être recadrées.', 400);
    mediaUrl = media.public_url;
    mediaMimeType = media.mime_type;
    mediaFileName = media.file_name;
  }

  if (!mediaUrl.startsWith('data:')) {
    // Fetch from external URL
    const response = await fetch(mediaUrl);
    if (!response.ok) throw new ApiError('Téléchargement de l\'image impossible.', 500);
    mediaUrl = `data:${mediaMimeType};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
  }

  // Extract base64 data
  const base64Match = mediaUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!base64Match) throw new ApiError('Format d\'image invalide.', 400);
  const [, mimeType, base64] = base64Match;
  const buffer = Buffer.from(base64, 'base64');

  // Crop and resize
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

  const outputBase64 = output.toString('base64');
  const dataUri = `data:image/webp;base64,${outputBase64}`;
  const fileName = (name ?? mediaFileName).replace(/[^a-zA-Z0-9._-]/g, '-').replace(/\.[^.]+$/, '') + '-1200x630.webp';

  let data: any;
  let error: any = null;

  if (usesLwsCatalog()) {
    try {
      const result = await newsroom<{ id: string; media_url: string }>(actor, 'media.create', {
        data: {
          original_path: fileName,
          media_url: dataUri,
          alt_text: mediaFileName,
          caption: '',
          credit: '',
          mime_type: 'image/webp',
          size_bytes: output.byteLength,
          width_px: 1200,
          height_px: 630,
        }
      });
      data = { ...result, public_url: result.media_url };
    } catch (e) {
      error = e;
    }
  } else {
    const db = getServerSupabase();
    const { data: dbData, error: dbError } = await db.from('media').insert({
      file_name: fileName,
      storage_path: dataUri,
      public_url: dataUri,
      mime_type: 'image/webp',
      size_bytes: output.byteLength,
      width: 1200,
      height: 630,
      uploaded_by: actor.user.id,
    }).select('*').single();
    data = dbData;
    error = dbError;
  }

  if (error) {
    throw new ApiError('Recadrage effectué mais impossible à enregistrer.', 403, 'UNAUTHORIZED');
  }

  await logAction(actor.user, 'media.crop', 'media', data.id, { source: mediaFileName, output: fileName });
  return created(data);
});