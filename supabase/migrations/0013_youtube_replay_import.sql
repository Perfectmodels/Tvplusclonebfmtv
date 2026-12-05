-- TV+ Afrique — import idempotent des replays YouTube.
-- À appliquer uniquement après contrôle des doublons sur la base cible.
ALTER TABLE public.episodes
  ADD COLUMN IF NOT EXISTS is_paid boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.episodes
    WHERE platform IS NOT NULL AND external_id IS NOT NULL
    GROUP BY platform, external_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'episodes contient déjà des doublons platform/external_id ; les corriger avant de créer l’index unique.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS episodes_platform_external_id_uidx
  ON public.episodes(platform, external_id);

CREATE INDEX IF NOT EXISTS episodes_public_free_idx
  ON public.episodes(aired_at DESC)
  WHERE status = 'published' AND is_paid = false;
