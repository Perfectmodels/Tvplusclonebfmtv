-- The HTTP client and import functions are accessible only to the job owner.
create schema replay_sync;
revoke all on schema replay_sync from public, anon, authenticated;
create extension http with schema replay_sync;
create function replay_sync.youtube_get(resource text, query_params jsonb)
returns jsonb language plpgsql set search_path = pg_catalog, replay_sync as $$
declare
  api_key text;
  response replay_sync.http_response;
  payload jsonb;
begin
  if resource not in ('channels', 'playlistItems', 'videos') then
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
$$;
revoke all on function replay_sync.youtube_get(text,jsonb) from public, anon, authenticated;
