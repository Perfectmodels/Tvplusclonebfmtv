-- Cache public des seules statistiques officielles YouTube, sans toucher à l'analytique locale.
CREATE TABLE public.replay_youtube_stats (
  episode_id uuid PRIMARY KEY REFERENCES public.episodes(id) ON DELETE CASCADE,
  video_id text NOT NULL CHECK (video_id ~ '^[a-zA-Z0-9_-]{11}$'),
  view_count bigint NOT NULL CHECK (view_count BETWEEN 0 AND 9007199254740991),
  fetched_at timestamptz NOT NULL
);
ALTER TABLE public.replay_youtube_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.replay_youtube_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.replay_youtube_stats TO anon, authenticated;
CREATE POLICY replay_youtube_stats_public_read ON public.replay_youtube_stats FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.episodes e
 WHERE e.id = replay_youtube_stats.episode_id
   AND e.status::text = 'published' AND e.is_paid = false
   AND e.platform::text = 'youtube' AND e.external_id = replay_youtube_stats.video_id));
CREATE FUNCTION replay_sync.refresh_youtube_view_counts() RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO pg_catalog, replay_sync
AS $function$
DECLARE
 current_batch text[];
 payload jsonb;
 affected integer;
 total_updated integer := 0;
 fetched timestamptz;
BEGIN
 IF NOT pg_try_advisory_xact_lock(1864094332) THEN RETURN 0; END IF;
 FOR current_batch IN
  WITH due_videos AS (
    SELECT e.external_id AS video_id,
           min(coalesce(s.fetched_at,'-infinity'::timestamptz)) AS last_fetched
    FROM public.episodes e
    LEFT JOIN public.replay_youtube_stats s
      ON s.episode_id = e.id AND s.video_id = e.external_id
    WHERE e.status::text='published' AND e.is_paid=false
      AND e.platform::text='youtube' AND e.external_id ~ '^[a-zA-Z0-9_-]{11}$'
    GROUP BY e.external_id
    HAVING min(coalesce(s.fetched_at,'-infinity'::timestamptz)) <= clock_timestamp()-interval '4 minutes'
    ORDER BY last_fetched, e.external_id LIMIT 250
  ), numbered AS (
    SELECT video_id, (row_number() over (order by last_fetched, video_id)-1)/50 AS batch
    FROM due_videos
  )
  SELECT array_agg(video_id ORDER BY video_id) FROM numbered GROUP BY batch ORDER BY batch
 LOOP
  payload := replay_sync.youtube_get('videos', jsonb_build_object(
    'part','statistics','id', array_to_string(current_batch,','),
    'fields','items(id,statistics/viewCount)'));
  fetched := clock_timestamp();
  INSERT INTO public.replay_youtube_stats (episode_id, video_id, view_count, fetched_at)
   SELECT e.id, e.external_id,
      CASE WHEN (item#>>'{statistics,viewCount}') ~ '^[0-9]{1,16}$'
            AND (item#>>'{statistics,viewCount}')::numeric <= 9007199254740991
           THEN (item#>>'{statistics,viewCount}')::bigint ELSE NULL END AS view_count,
      fetched
   FROM jsonb_array_elements(payload->'items') AS item
   JOIN public.episodes e ON e.external_id=item->>'id'
   WHERE e.external_id=ANY(current_batch) AND e.platform::text='youtube'
     AND e.status::text='published' AND e.is_paid=false
     AND (item#>>'{statistics,viewCount}') ~ '^[0-9]{1,16}$'
     AND CASE WHEN (item#>>'{statistics,viewCount}') ~ '^[0-9]{1,16}$'
          THEN (item#>>'{statistics,viewCount}')::numeric <= 9007199254740991 ELSE false END
   ON CONFLICT (episode_id) DO UPDATE SET
     video_id=EXCLUDED.video_id, view_count=EXCLUDED.view_count, fetched_at=EXCLUDED.fetched_at;
   GET DIAGNOSTICS affected = ROW_COUNT;
   total_updated := total_updated + affected;
 END LOOP;
 RETURN total_updated;
END;
$function$;
REVOKE ALL ON FUNCTION replay_sync.refresh_youtube_view_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION replay_sync.refresh_youtube_view_counts() TO postgres;
-- Low-quota batched refresh, independent of replay imports and live streams.
SELECT cron.schedule('tvplus-youtube-view-counts', '*/5 * * * *', 'select replay_sync.refresh_youtube_view_counts()');