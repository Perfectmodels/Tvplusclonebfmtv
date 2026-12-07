/**
 * Sonde l'API LWS pour connaître les opérations media disponibles.
 * Usage : node tests/lws-media-probe.mjs
 */

const KEY = 'Oqc2Iz7dldHApyP1nVtyWntnpmCwKyDxpGiGdDWxsKU=';
const ENDPOINT = 'https://www.tvplusafrique.com/api-v3/index.php';
const MEDIA_ENDPOINT = 'https://www.tvplusafrique.com/tvplus-media/index.php';
const MEDIA_KEY = 'c11730275fabab00ee0909a0fc8ac91bcd1f9d9783ff49188826d094f5f24b17';

async function call(url, operation, data = {}, key = KEY) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify({ operation, data }),
    signal: AbortSignal.timeout(12000),
  });
  const text = await r.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = text; }
  return { status: r.status, body: parsed };
}

async function get(url, key = KEY) {
  const r = await fetch(url, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${key}` },
    signal: AbortSignal.timeout(8000),
  });
  const text = await r.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = text; }
  return { status: r.status, body: parsed };
}

function print(label, result) {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`${label} [HTTP ${result.status}]`);
  const body = typeof result.body === 'string'
    ? result.body.slice(0, 600)
    : JSON.stringify(result.body, null, 2).slice(0, 800);
  console.log(body);
}

console.log('TV+ LWS API — Sonde Media\n');

// 1. Ping éditorial
let r = await get(ENDPOINT);
print('GET /api-v3/index.php (ping)', r);

// 2. Ping media endpoint
try {
  r = await get(MEDIA_ENDPOINT, MEDIA_KEY);
  print('GET /tvplus-media/index.php (ping)', r);
} catch (e) {
  console.log('\nMedia endpoint inaccessible :', e.message);
}

// 3. media.list via éditorial
r = await call(ENDPOINT, 'media.list', { page: 1, pageSize: 5 });
print('media.list (editorial API)', r);

// 4. media.list via media endpoint
try {
  r = await call(MEDIA_ENDPOINT, 'media.list', { page: 1, pageSize: 5 }, MEDIA_KEY);
  print('media.list (media API)', r);
} catch (e) {
  console.log('\nmedia.list media API échoué :', e.message);
}

// 5. Découverte d'opérations
for (const op of ['operations', 'help', 'schema', 'media.upload', 'upload', 'media.store']) {
  try {
    r = await call(ENDPOINT, op, {});
    print(`opération "${op}"`, r);
  } catch (e) {
    console.log(`\n"${op}" → erreur réseau: ${e.message}`);
  }
}

// 6. Test media.create (dry-run avec URL externe)
r = await call(ENDPOINT, 'media.create', {
  data: {
    original_path: 'test-probe.webp',
    media_url: 'https://placehold.co/1200x630.webp',
    alt_text: 'Image de test sonde',
    caption: '',
    credit: '',
    mime_type: 'image/webp',
    size_bytes: 10000,
    width_px: 1200,
    height_px: 630,
  },
  actor_id: 'probe-test',
});
print('media.create (dry-run URL externe)', r);

// 7. Test media.upload avec base64 miniature (10×10 WebP synthétique)
// petit WebP 10x10 blanc encodé base64
const TINY_WEBP_B64 = 'UklGRlYAAABXRUJQVlA4IEoAAADQAQCdASoKAAoAAUAmJZQCdAEO/gHOAAD++Hv/xJn/8v/t3f/4X/4A';
const tinyBuf = Buffer.from(TINY_WEBP_B64, 'base64');
r = await call(ENDPOINT, 'media.upload', {
  data: {
    file_base64: TINY_WEBP_B64,
    mime_type: 'image/webp',
    file_name: 'test-probe.webp',
    alt_text: 'Sonde upload',
    size_bytes: tinyBuf.length,
    width_px: 10,
    height_px: 10,
  },
  actor_id: 'probe-test',
});
print('media.upload (base64 miniature)', r);

console.log('\n\nSonde terminée.');
