import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { ApiError, handleRoute, ok } from '../../../../../lib/api/response';
import { createSproutUploadToken, requireSproutConfig } from '../../../../../lib/sprout/api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const payload = z
  .object({
    title: z.string().trim().min(2, 'Le titre doit contenir au moins 2 caractères.').max(200),
    description: z.string().trim().max(4000).default(''),
    privacy: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
    password: z.string().trim().max(200).optional(),
  })
  .refine(
    (value) => value.privacy !== 1 || Boolean(value.password && value.password.length >= 4),
    { message: 'Un mot de passe d’au moins 4 caractères est requis pour une vidéo protégée.', path: ['password'] },
  );

export const POST = handleRoute(async (request: NextRequest) => {
  await requireV2Api('media.upload');
  requireSproutConfig();
  const parsed = payload.safeParse(await request.json());
  if (!parsed.success) {
    throw new ApiError(
      parsed.error.issues[0]?.message || 'Informations de téléversement invalides.',
      400,
      'BAD_REQUEST',
      parsed.error.flatten(),
    );
  }
  const token = await createSproutUploadToken(parsed.data);
  return ok(token);
});
