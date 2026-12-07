import { NextRequest } from 'next/server';
import { requireV2Api } from '@/lib/auth/v2-admin';
import { ApiError, handleRoute, ok } from '@/lib/api/response';
import { SPROUT_VIDEO_ID, uploadSproutPoster } from '@/lib/sprout/api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };

const MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'video/mp4']);

export const POST = handleRoute(async (request: NextRequest, { params }: Context) => {
  await requireV2Api('media.upload');
  const { id } = await params;
  if (!SPROUT_VIDEO_ID.test(id)) throw new ApiError('Identifiant de vidéo invalide.', 400);

  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new ApiError('Choisissez une image ou un GIF.', 400);
  if (!MIME.has(file.type)) {
    throw new ApiError('Format de miniature non pris en charge. Utilisez JPG, PNG, GIF ou MP4.', 400);
  }
  const isStill = file.type === 'image/jpeg' || file.type === 'image/jpg' || file.type === 'image/png';
  const maxBytes = isStill ? 500 * 1024 : 4 * 1024 * 1024;
  if (!file.size || file.size > maxBytes) {
    throw new ApiError(
      isStill ? 'La miniature JPG ou PNG doit peser au maximum 500 Ko.' : 'Le GIF ou MP4 doit peser au maximum 4 Mo.',
      413,
      'BAD_REQUEST',
    );
  }

  return ok(await uploadSproutPoster(id, file));
});
