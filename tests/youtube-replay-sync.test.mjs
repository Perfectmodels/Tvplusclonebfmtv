import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isCompletedPublicLive,
  matchYouTubeShow,
  parseYouTubeDuration,
  toYouTubeEpisodeInsert,
} from '../lib/youtube/replay-sync-core.ts';

test('parse les durées YouTube ISO-8601', () => {
  assert.equal(parseYouTubeDuration('PT1H2M3S'), 3723);
  assert.equal(parseYouTubeDuration('PT42M'), 2520);
  assert.equal(parseYouTubeDuration('PT0S'), 0);
  assert.equal(parseYouTubeDuration('P1D'), null);
  assert.equal(parseYouTubeDuration(undefined), null);
});

test('ne retient que les directs terminés, publics et intégrables', () => {
  const valid = {
    id: 'abcdefghijk',
    liveStreamingDetails: { actualStartTime: '2026-12-01T10:00:00Z', actualEndTime: '2026-12-01T11:00:00Z' },
    status: { privacyStatus: 'public', embeddable: true },
  };
  assert.equal(isCompletedPublicLive(valid), true);
  assert.equal(isCompletedPublicLive({ ...valid, liveStreamingDetails: { actualStartTime: '2026-12-01T10:00:00Z' } }), false);
  assert.equal(isCompletedPublicLive({ ...valid, status: { privacyStatus: 'private', embeddable: true } }), false);
  assert.equal(isCompletedPublicLive({ ...valid, status: { privacyStatus: 'public', embeddable: false } }), false);
});

test('associe le replay au nom d’émission le plus précis', () => {
  const shows = [
    { id: '1', slug: 'mid', title: 'Mid' },
    { id: '2', slug: 'mid-infos', title: 'Mid Infos' },
    { id: '3', slug: 'parlons-en', title: 'Parlons-en' },
  ];
  const result = matchYouTubeShow({ snippet: { title: 'MID INFOS | Les grandes actualités', description: '' } }, shows);
  assert.equal(result?.id, '2');
  assert.equal(matchYouTubeShow({ snippet: { title: 'Une émission sans nom', description: '' } }, shows), null);
});

test('construit une fiche replay publique avec la date réelle du direct', () => {
  const video = {
    id: 'abcdefghijk',
    snippet: {
      title: 'MID INFOS — Édition spéciale',
      description: 'Le journal de TV+ Afrique',
      publishedAt: '2026-12-01T10:00:00Z',
      thumbnails: { high: { url: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg' } },
    },
    contentDetails: { duration: 'PT1H2M3S' },
    liveStreamingDetails: { actualStartTime: '2026-12-01T10:00:00Z', actualEndTime: '2026-12-01T11:02:03Z' },
    status: { privacyStatus: 'public', embeddable: true },
  };
  const row = toYouTubeEpisodeInsert(video, 'show-uuid');
  assert.equal(row?.show_id, 'show-uuid');
  assert.equal(row?.platform, 'youtube');
  assert.equal(row?.external_id, 'abcdefghijk');
  assert.equal(row?.duration_seconds, 3723);
  assert.equal(row?.status, 'published');
  assert.equal(row?.source_url, 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(row?.thumbnail_url, 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg');
  assert.equal(row?.publish_at, '2026-12-01T11:02:03.000Z');
});
