-- New optional creative only; existing campaigns and dates remain intact.
BEGIN;
ALTER TABLE public.homepage_ad_slots ADD COLUMN IF NOT EXISTS mobile_image_url text NOT NULL DEFAULT '';
ALTER TABLE public.homepage_ad_slots ADD CONSTRAINT homepage_ad_mobile_image_url_length CHECK (char_length(mobile_image_url)<=700);
GRANT UPDATE (mobile_image_url,starts_at,ends_at) ON public.homepage_ad_slots TO authenticated;
-- Existing RLS policy homepage_ad_admin_update continues to require settings.manage.
NOTIFY pgrst, 'reload schema';
COMMIT;
