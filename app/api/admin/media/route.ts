import { NextRequest } from 'next/server';
import { requireApiPermission, logAction } from '../../../../lib/auth/api';
import { PERMISSIONS } from '../../../../lib/auth/permissions';
import { getServerSupabase } from '../../../../lib/supabase/server';
import { handleRoute, ok, created, ApiError } from '../../../../lib/api/response';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { usesLwsCatalog, newsroom } from '../../../../lib/admin-v2/lws';
import { sanitizeString, isValidFileType } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4'];
const MAX_BYTES = 20 * 1024 * 1024;
const IMAGE_MAX_BYTES = 1024 * 1024;

export const GET = handleRoute(async (request: NextRequest) => {
  await requireApiPermission(PERMISSIONS.MEDIA_UPLOAD);
  const q = sanitizeString(request.nextUrl.searchParams.get('q') ?? '', 100);
  if (usesLwsCatalog()) {
    return ok({ items: [], total: 0 });
  }
  const db = getServerSupabase();
  let query = db.from('media').select('*').order('created_at', { ascending: false }).limit(100);
  if (q) query = query.ilike('file_name', `%${q}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ok({ items: data ?? [], total: data?.length ?? 0 });
});

export const POST = handleRoute(async (request: NextRequest) => {
  const actor = await requireApiPermission(PERMISSIONS.MEDIA_UPLOAD);
  const form = await request.formData();
  const file = form.get('file');

  if (!(file instanceof File)) throw new ApiError('Aucun fichier reçu.', 400);
  if (!ALLOWED.includes(file.type)) throw new ApiError('Format non autorisé. Utilisez JPG, PNG, WebP, GIF ou MP4.', 400);
  if (file.size > MAX_BYTES) throw new ApiError('Le fichier dépasse 20 Mo.', 400);
  
  // Validate file extension matches MIME type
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
      const source = sharp(bytes, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' });
      const metadata = await source.metadata();
      width = metadata.width ?? null;
      height = metadata.height ?? null;
      if (!metadata.format || !['jpeg', 'png', 'webp', 'avif', 'gif', 'tiff', 'heif', 'bmp'].includes(metadata.format))
        throw new Error('Invalid image');
      // Convert to WebP, max 1MB
      for (const quality of [82, 70, 58, 45]) {
        const output = await sharp(bytes, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' })
          .rotate().resize(1200, 630, { fit: 'cover', position: 'attention' })
          .webp({ quality, effort: 4 }).toBuffer();
        if (output.length <= IMAGE_MAX_BYTES) { processed = output; mimeType = 'image/webp'; break; }
      }
    } catch { throw new ApiError('Image illisible ou format non compatible.', 400); }
    if (!processed) throw new ApiError('Image trop volumineuse après optimisation (1 Mo maximum).', 400);
  } else {
    // For video, keep original
    processed = Buffer.from(await file.arrayBuffer());
  }

  const base64 = processed.toString('base64');
  const dataUri = `data:${mimeType};base64,${base64}`;
  
  // Sanitize filename for storage
  const safeFileName = sanitizeString(file.name, 120);

  let data: any;
  let error: any = null;

  if (usesLwsCatalog()) {
    try {
      const result = await newsroom<{ id: string; media_url: string }>(actor, 'media.create', {
        data: {
          original_path: `${randomUUID()}.${mimeType === 'image/webp' ? 'webp' : 'mp4'}`,
          media_url: dataUri,
          alt_text: safeFileName,
          caption: '',
          credit: '',
          mime_type: mimeType,
          size_bytes: processed.length,
          width_px: width,
          height_px: height,
        }
      });
      data = result;
    } catch (e) {
      error = e;
    }
  } else {
    const db = getServerSupabase();
    const { data: dbData, error: dbError } = await db.from('media').insert({
      file_name: safeFileName,
      storage_path: dataUri,
      public_url: dataUri,
      mime_type: mimeType,
      size_bytes: processed.length,
      uploaded_by: actor.user.id,
    }).select('*').single();
    data = dbData;
    error = dbError;
  }

  if (error) {
    throw new ApiError('Image envoyée mais impossible à enregistrer dans la médiathèque.', 403, 'UNAUTHORIZED');
  }

  await logAction(actor.user, 'media.upload', 'media', data.id, { file_name: safeFileName });
  return created(data);
});