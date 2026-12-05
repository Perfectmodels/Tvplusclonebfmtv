CREATE OR REPLACE FUNCTION replay_sync.youtube_get(resource text, query_params jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'replay_sync'
AS $function$
declare
  api_key text;
  response replay_sync.http_response;
  payload jsonb;
begin
  if resource not in ('channels', 'playlistItems', 'videos', 'search') then
    raise exception 'Unsupported YouTube resource';
  end if;
  select decrypted_secret into strict api_key from vault.decrypted_secrets where name = 'tvplus_youtube_replay_api_key';
  select * into response from replay_sync.http_get(
    'https://www.googleapis.com/youtube/v3/' || resource,
    query_params || jsonb_build_object('key', api_key)
  );
  payload := response.content::jsonb;
  if response.status <> 200 then
    raise exception 'YouTube % HTTP % (%)', resource, response.status,
      coalesce(payload #>> '{error,errors,0,reason}', 'unavailable');
  end if;
  return payload;
end;
$function$;

create table public.youtube_live_now (
  channel_id text primary key,
  video_id text check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null,
  checked_at timestamptz not null,
  upcoming_title text,
  upcoming_at timestamptz
);
alter table public.youtube_live_now enable row level security;
revoke all on public.youtube_live_now from public, anon, authenticated;
grant select on public.youtube_live_now to anon, authenticated;
create policy youtube_live_catalog_read on public.youtube_live_now for select to anon, authenticated using (true);

create function replay_sync.refresh_live()
returns void language plpgsql set search_path=pg_catalog as $$
declare
  channel constant text := 'UC3vC6Or1bs1lrgyKBpzbQbQ';
  ids text;
  videos jsonb := '[]';
  current_video jsonb;
  upcoming_video jsonb;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('tvplus.youtube.live',0)) then return; end if;
  with candidates as (
    select item#>>'{id,videoId}' as id from jsonb_array_elements(
      replay_sync.youtube_get('search', jsonb_build_object('part','snippet','channelId',channel,'type','video',
        'eventType','live','maxResults',5))->'items') item
    union
    select item#>>'{contentDetails,videoId}' from jsonb_array_elements(
      replay_sync.youtube_get('playlistItems', jsonb_build_object('part','contentDetails',
        'playlistId','UU3vC6Or1bs1lrgyKBpzbQbQ','maxResults',40))->'items') item
  ) select string_agg(id,',') into ids from candidates where id ~ '^[A-Za-z0-9_-]{11}$';
  if ids is not null then
    select jsonb_agg(v) into videos from jsonb_array_elements(replay_sync.youtube_get('videos',
      jsonb_build_object('part','snippet,status,liveStreamingDetails','id',ids))->'items') v
      where v#>>'{snippet,channelId}'=channel and v#>>'{status,privacyStatus}'='public' and v#>>'{status,embeddable}'='true';
  end if;
  select v into current_video from jsonb_array_elements(videos) v where v#>>'{snippet,liveBroadcastContent}'='live'
    and v#>>'{liveStreamingDetails,actualStartTime}' is not null and v#>>'{liveStreamingDetails,actualEndTime}' is null
    order by (v#>>'{liveStreamingDetails,actualStartTime}')::timestamptz desc limit 1;
  select v into upcoming_video from jsonb_array_elements(videos) v where v#>>'{snippet,liveBroadcastContent}'='upcoming'
    and (v#>>'{liveStreamingDetails,scheduledStartTime}')::timestamptz>=now()
    order by (v#>>'{liveStreamingDetails,scheduledStartTime}')::timestamptz limit 1;
  insert into public.youtube_live_now values(channel,current_video->>'id',
    coalesce(current_video#>>'{snippet,title}',''),now(),upcoming_video#>>'{snippet,title}',
    (upcoming_video#>>'{liveStreamingDetails,scheduledStartTime}')::timestamptz)
  on conflict(channel_id) do update set video_id=excluded.video_id,title=excluded.title,checked_at=excluded.checked_at,
    upcoming_title=excluded.upcoming_title,upcoming_at=excluded.upcoming_at;
end;
$$;
revoke all on function replay_sync.refresh_live() from public, anon, authenticated;
select cron.schedule('tvplus-youtube-direct','*/30 * * * *','select replay_sync.refresh_live()');
