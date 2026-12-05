-- Runs server-side even when the website has no visitors.
select cron.schedule('tvplus-youtube-replays-15min', '*/15 * * * *',
  'select replay_sync.refresh_replays()');
