import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireV2Api } from '../../../../../../lib/auth/v2-admin';
import { ApiError, handleRoute, ok } from '../../../../../../lib/api/response';
import {
  SPROUT_VIDEO_ID,
  deleteSproutVideo,
  getSproutVideo,
  updateSproutVideo,
} from '../../../../../../lib/sprout/api';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };

const patchPayload = z
  .object({
    title: z.string().trim().min(2, 'Le titre doit contenir au moins 2 caractères.').max(200).optional(),
    description: z.string().trim().max(4000).optional(),
    privacy: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    password: z.string().trim().max(200).nullable().optional(),
    posterframeNumber: z.number().int().min(0).max(9).optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: 'Aucune modification à enregistrer.',
  })
  .refine(
    (value) => value.privacy !== 1 || value.password === undefined || (value.password || '').length >= 4,
    { message: 'Un mot de passe d’au moins 4 caractères est requis.', path: ['password'] },
  );

function checkedId(value: string) {
  if (!SPROUT_VIDEO_ID.test(value)) throw new ApiError('Identifiant de vidéo invalide.', 400);
  return value;
}

export const GET = handleRoute(async (_request: NextRequest, { params }: Context) => {
  await requireV2Api('media.upload');
  const { id } = await params;
  return ok(await getSproutVideo(checkedId(id)));
});

export const PATCH = handleRoute(async (request: NextRequest, { params }: Context) => {
  await requireV2Api('media.upload');
  const { id } = await params;
  const parsed = patchPayload.safeParse(await request.json());
  if (!parsed.success) {
    throw new ApiError(
      parsed.error.issues[0]?.message || 'Modifications invalides.',
      400,
      'BAD_REQUEST',
      parsed.error.flatten(),
    );
  }
  const value = parsed.data;
  if (value.privacy === 1 && value.password === null) {
    throw new ApiError('Choisissez un mot de passe pour protéger cette vidéo.', 400);
  }
  const updated = await updateSproutVideo(checkedId(id), {
    title: value.title,
    description: value.description,
    privacy: value.privacy,
    password: value.password === undefined ? undefined : value.password,
    posterframeNumber: value.posterframeNumber,
  });
  return ok(updated);
});

export const DELETE = handleRoute(async (_request: NextRequest, { params }: Context) => {
  await requireV2Api('media.delete');
  const { id } = await params;
  checkedId(id);
  await deleteSproutVideo(id);
  return ok({ deleted: true, id });
});
