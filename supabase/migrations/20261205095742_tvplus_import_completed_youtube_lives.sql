-- Source: @TvplusafriqueLive. Only finished, public, embeddable live streams qualify.
create table replay_sync.catalog_state (
  channel_id text primary key,
  archive_cursor text
);
create table replay_sync.imported_videos (
  video_id text primary key,
  imported_at timestamptz not null default now()
);
revoke all on all tables in schema replay_sync from public, anon, authenticated;

create function replay_sync.store_video(video jsonb)
returns boolean language plpgsql set search_path = pg_catalog as $$
declare
  snippet jsonb := video->'snippet';
  live jsonb := video->'liveStreamingDetails';
  video_id text := video->>'id';
  title_key text;
  program_slug text;
  program_id uuid;
begin
  if (video_id ~ '^[A-Za-z0-9_-]{11}$'
      and snippet->>'channelId' = 'UC3vC6Or1bs1lrgyKBpzbQbQ'
      and length(trim(snippet->>'title')) > 0
      and video#>>'{status,privacyStatus}' = 'public'
      and video#>>'{status,uploadStatus}' = 'processed'
      and video#>>'{status,embeddable}' = 'true'
      and live->>'actualStartTime' is not null
      and live->>'actualEndTime' is not null) is not true then
    return false;
  end if;

  insert into replay_sync.imported_videos values (video_id, now())
  on conflict do nothing;
  if not found then return false; end if;

  -- Preserve editorial decisions, including a previously created draft or a deletion.
  if exists (select 1 from public.episodes e where
    (e.platform='youtube' and e.external_id=video_id)
    or e.source_url ~ ('(youtu[.]be/|[?&]v=|/embed/|/live/)' || video_id || '([?&#/]|$)')) then
    return false;
  end if;
  title_key := regexp_replace(translate(lower(snippet->>'title'), 'éèêëàâîïôùûç’', 'eeeeaaiiouuc '), '[^a-z0-9]+',' ','g');
  program_slug := case
    when title_key ~ '\mmid *infos?\M' then 'mid-info-de-la-semaine'
    when title_key ~ '\mparlons *en\M' then 'parlons-en'
    when title_key ~ '\m(120|cent vingt) *minutes?\M' then 'cent-vingt-minutes-d-infos'
    when title_key ~ '\mrestez avec l ?actu' then 'restez-avec-l-actu-du-soir'
    when title_key ~ '\mdirect de l ?info' then 'le-direct-de-l-info'
    when title_key ~ '\m12 *h? *45\M|\minfo du week' then 'info-du-week'
    when title_key ~ '\mempreinte\M' then 'empreinte'
    when title_key ~ '\mon vient chez vous\M' then 'on-vient-chez-vous'
    when lower(snippet->>'title') ~ 'sport *[+]|sport *plus' then 'sport-plus'
    when title_key ~ 'debat d ?afrique' then 'le-debat-d-afrique'
    when title_key ~ 'c(oe|o)ur ouvert' or lower(snippet->>'title') like '%cœur ouvert%' then 'a-coeur-ouvert-du-samedi'
    when title_key ~ 'premieres? infos?' then 'premiere-infos'
    when title_key ~ 'dernieres? infos?' then 'dernieres-infos'
    else 'autres-emissions'
  end;
  select id into strict program_id from public.shows where slug = program_slug;
  insert into public.episodes(show_id,title,description,aired_at,duration_seconds,platform,external_id,status,source_url,thumbnail_url)
  values (program_id,left(trim(snippet->>'title'),200),left(coalesce(snippet->>'description',''),1600),
    (live->>'actualStartTime')::timestamptz,
    extract(epoch from (video#>>'{contentDetails,duration}')::interval)::integer,
    'youtube',video_id,'published','https://www.youtube.com/watch?v=' || video_id,
    coalesce(snippet#>>'{thumbnails,high,url}',snippet#>>'{thumbnails,medium,url}',snippet#>>'{thumbnails,default,url}',''));
  return true;
end;
$$;

create function replay_sync.refresh_replays()
returns integer language plpgsql set search_path = pg_catalog as $$
declare
  channel_id constant text := 'UC3vC6Or1bs1lrgyKBpzbQbQ';
  playlist_id text;
  archive_page text;
  page_params jsonb;
  page_result jsonb;
  ids text;
  video jsonb;
  added integer := 0;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('tvplus.youtube.replays',0)) then return 0; end if;
  select replay_sync.youtube_get('channels',jsonb_build_object('part','contentDetails','id',channel_id))
    #>> '{items,0,contentDetails,relatedPlaylists,uploads}' into playlist_id;
  if playlist_id is null then raise exception 'YouTube uploads playlist unavailable'; end if;
  select s.archive_cursor into archive_page from replay_sync.catalog_state s where s.channel_id='UC3vC6Or1bs1lrgyKBpzbQbQ';
  page_params := jsonb_build_object('part','contentDetails','playlistId',playlist_id,'maxResults',50);

  -- Always poll the latest uploads. Also advance one page through the archive each run.
  for batch in 1..2 loop
    if batch=2 and archive_page is null then exit; end if;
    page_result := replay_sync.youtube_get('playlistItems',page_params ||
      case when batch=2 then jsonb_build_object('pageToken',archive_page) else '{}'::jsonb end);
    select string_agg(item#>>'{contentDetails,videoId}',',') into ids
      from jsonb_array_elements(page_result->'items') item;
    if ids is not null then
      for video in select value from jsonb_array_elements(replay_sync.youtube_get('videos',
        jsonb_build_object('part','snippet,status,contentDetails,liveStreamingDetails','id',ids))->'items')
      loop
        if replay_sync.store_video(video) then added := added+1; end if;
      end loop;
    end if;
    if batch=1 and archive_page is null then exit; end if;
  end loop;
  insert into replay_sync.catalog_state as s values (channel_id,page_result->>'nextPageToken')
  on conflict on constraint catalog_state_pkey do update set archive_cursor=excluded.archive_cursor;
  return added;
end;
$$;
revoke all on all functions in schema replay_sync from public, anon, authenticated;

