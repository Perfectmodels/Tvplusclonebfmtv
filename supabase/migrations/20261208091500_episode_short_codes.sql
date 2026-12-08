-- Apply before deploying the short replay links feature.
-- A bounded sequence guarantees no collision, including concurrent imports.
-- Existing UUIDs and legacy source identifiers are not changed.
BEGIN;
CREATE SEQUENCE public.episode_short_code_seq AS bigint MINVALUE 1 MAXVALUE 4294967295 NO CYCLE;
REVOKE ALL ON SEQUENCE public.episode_short_code_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.episode_short_code_seq TO authenticated, service_role;
ALTER TABLE public.episodes ADD COLUMN short_code text NOT NULL
 DEFAULT pg_catalog.lpad(pg_catalog.to_hex(pg_catalog.nextval('public.episode_short_code_seq'::regclass)),8,'0');
ALTER SEQUENCE public.episode_short_code_seq OWNED BY public.episodes.short_code;
ALTER TABLE public.episodes ADD CONSTRAINT episodes_short_code_format CHECK (short_code ~ '^[0-9a-f]{8}$');
ALTER TABLE public.episodes ADD CONSTRAINT episodes_short_code_key UNIQUE (short_code);
-- Do not allow subsequent edits/imports to change an existing public link.
CREATE FUNCTION public.protect_episode_short_code() RETURNS trigger
 LANGUAGE plpgsql SET search_path = '' AS $$
 BEGIN
  IF NEW.short_code IS DISTINCT FROM OLD.short_code THEN
   RAISE EXCEPTION 'Replay short code is immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
 END;
 $$;
REVOKE ALL ON FUNCTION public.protect_episode_short_code() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_episode_short_code BEFORE UPDATE OF short_code ON public.episodes
 FOR EACH ROW EXECUTE FUNCTION public.protect_episode_short_code();
NOTIFY pgrst, 'reload schema';
COMMIT;
