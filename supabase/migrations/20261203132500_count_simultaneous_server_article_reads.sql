CREATE OR REPLACE FUNCTION public.record_server_article_read(p_short_code text)
RETURNS bigint
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH counted AS (
    INSERT INTO public.article_read_stats AS stats (article_id, reads, last_recorded_at)
    SELECT a.id, 1, clock_timestamp()
      FROM public.articles AS a
     WHERE a.short_code = p_short_code
       AND a.status = 'published'::public.article_status
       AND a.published_at <= now()
    ON CONFLICT (article_id) DO UPDATE
      SET reads = stats.reads + 1, last_recorded_at = clock_timestamp()
    RETURNING reads
  )
  SELECT (SELECT reads FROM counted)
$$;
REVOKE ALL ON FUNCTION public.record_server_article_read(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_server_article_read(text) TO service_role;
