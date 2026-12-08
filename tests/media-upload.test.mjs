/**
 * Tests du téléversement d'images pour les articles (admin-v2/media).
 *
 * On simule les comportements de la route POST /api/admin-v2/media sans
 * démarrer Next.js : on importe uniquement la logique pure (sharp, validation)
 * et on reproduit les chemins critiques identifiés dans route.ts.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// ─── Utilitaires copiés depuis route.ts ─────────────────────────────────────

const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/avif',
  'image/gif', 'image/tiff', 'image/heic', 'image/heif', 'image/bmp',
]);
const MAX_BYTES = 1024 * 1024; // 1 Mo

function validateMime(type) {
  return ALLOWED_TYPES.has(type);
}

function validateSize(size) {
  return size > 0 && size <= MAX_BYTES;
}

async function processImage(buffer) {
  const src = sharp(buffer, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' });
  const metadata = await src.metadata();
  const validFormats = ['jpeg', 'png', 'webp', 'avif', 'gif', 'tiff', 'heif', 'bmp'];
  if (!metadata.format || !validFormats.includes(metadata.format)) {
    throw new Error('Image illisible ou format non compatible.');
  }
  for (const quality of [82, 70, 58, 45]) {
    const output = await sharp(buffer, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' })
      .rotate()
      .resize(1200, 630, { fit: 'cover', position: 'attention' })
      .webp({ quality, effort: 4 })
      .toBuffer();
    if (output.length <= MAX_BYTES) {
      return { buffer: output, mime: 'image/webp', width: 1200, height: 630 };
    }
  }
  throw new Error('Image trop volumineuse après optimisation (1 Mo maximum).');
}

// ─── Fabrique une image PNG minimale en mémoire ───────────────────────────────

async function makePng(width = 100, height = 100) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 100, g: 150, b: 200 } },
  }).png().toBuffer();
}

async function makeJpeg(width = 100, height = 100) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 100, b: 50 } },
  }).jpeg({ quality: 80 }).toBuffer();
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test('MIME valide : JPEG, PNG, WebP, AVIF, GIF, TIFF, BMP sont acceptés', () => {
  const accepted = ['image/jpeg', 'image/png', 'image/webp', 'image/avif',
                    'image/gif', 'image/tiff', 'image/bmp'];
  for (const type of accepted) {
    assert.ok(validateMime(type), `${type} devrait être accepté`);
  }
});

test('MIME invalide : video/mp4 et application/pdf sont rejetés', () => {
  for (const type of ['video/mp4', 'application/pdf', 'text/html', 'image/svg+xml']) {
    assert.ok(!validateMime(type), `${type} devrait être rejeté`);
  }
});

test('Taille valide : un fichier de 500 Ko est accepté', () => {
  assert.ok(validateSize(500 * 1024));
});

test('Taille invalide : un fichier de 0 octet est rejeté', () => {
  assert.ok(!validateSize(0));
});

test('Taille invalide : un fichier > 1 Mo est rejeté avant traitement', () => {
  assert.ok(!validateSize(MAX_BYTES + 1));
});

test('processImage : une image PNG 100×100 est convertie en WebP 1200×630 ≤ 1 Mo', async () => {
  const png = await makePng(100, 100);
  const result = await processImage(png);
  assert.equal(result.mime, 'image/webp');
  assert.equal(result.width, 1200);
  assert.equal(result.height, 630);
  assert.ok(result.buffer.length <= MAX_BYTES,
    `Taille attendue ≤ 1 Mo, obtenu ${result.buffer.length} octets`);
});

test('processImage : une image JPEG 100×100 est convertie en WebP 1200×630 ≤ 1 Mo', async () => {
  const jpeg = await makeJpeg(100, 100);
  const result = await processImage(jpeg);
  assert.equal(result.mime, 'image/webp');
  assert.ok(result.buffer.length <= MAX_BYTES);
});

test('processImage : une image PNG large (3000×3000) reste ≤ 1 Mo après optimisation', async () => {
  const big = await sharp({
    create: { width: 3000, height: 3000, channels: 3, background: { r: 80, g: 160, b: 240 } },
  }).png({ compressionLevel: 1 }).toBuffer();
  const result = await processImage(big);
  assert.equal(result.mime, 'image/webp');
  assert.ok(result.buffer.length <= MAX_BYTES,
    `Image large non compressée sous 1 Mo : ${result.buffer.length} octets`);
});

test('processImage : un buffer aléatoire (non-image) lève une erreur', async () => {
  const garbage = Buffer.alloc(2048, 0xff);
  await assert.rejects(() => processImage(garbage), /illisible|format/i);
});

test('Route upload : ImgBB Vault server-only + enregistrement Supabase', () => {
  const routeSrc=readFileSync(join(ROOT,'app/api/admin-v2/media/route.ts'),'utf8');
  assert.ok(routeSrc.includes("requireV2Api('media.upload')"));
  assert.ok(routeSrc.includes("rpc('tvplus_legacy_imgbb_key')"));
  assert.ok(routeSrc.includes("https://api.imgbb.com/1/upload"));
  assert.ok(routeSrc.includes("db.from('media').insert"));
  assert.ok(routeSrc.includes("db.storage.from('media').upload"));
  assert.ok(!routeSrc.includes('BLOB_READ_WRITE_TOKEN'));
  assert.ok(!routeSrc.includes('newsroom('));
});

test('getExternalMediaUrl : URL Vercel Blob publique reconnue', async () => {
  const { getExternalMediaUrl } = await import('../lib/media-url.ts');
  const media = {
    bucket: 'vercel-blob',
    path: 'https://abc123.public.blob.vercel-storage.com/article-covers/img.webp',
    imgbb_url: null,
  };
  const url = getExternalMediaUrl(media);
  assert.equal(url, 'https://abc123.public.blob.vercel-storage.com/article-covers/img.webp');
});

test('getExternalMediaUrl : bucket Supabase renvoie imgbb_url comme fallback', async () => {
  const { getExternalMediaUrl } = await import('../lib/media-url.ts');
  const media = {
    bucket: 'supabase-storage',
    path: 'media/covers/img.webp',
    imgbb_url: 'https://i.ibb.co/xyz/img.webp',
  };
  const url = getExternalMediaUrl(media);
  assert.equal(url, 'https://i.ibb.co/xyz/img.webp');
});

test('getExternalMediaUrl : path non-HTTPS rejeté (retourne null)', async () => {
  const { getExternalMediaUrl } = await import('../lib/media-url.ts');
  const media = {
    bucket: 'vercel-blob',
    path: 'http://abc123.public.blob.vercel-storage.com/img.webp',
    imgbb_url: null,
  };
  const url = getExternalMediaUrl(media);
  assert.equal(url, null, 'HTTP non sécurisé doit retourner null');
});

test('getExternalMediaUrl : path invalide (non-URL) ne lève pas d exception', async () => {
  const { getExternalMediaUrl } = await import('../lib/media-url.ts');
  const media = { bucket: 'vercel-blob', path: 'pas-une-url', imgbb_url: null };
  assert.doesNotThrow(() => getExternalMediaUrl(media));
  assert.equal(getExternalMediaUrl(media), null);
});
