/** Visuels officiels fournis par TV+ pour les émissions de la grille. */
export function programArtwork(title: string, slug = ''): string | undefined {
  const key = (title + ' ' + slug).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (/\bempreinte\b/.test(key)) return '/programmes/empreinte.jpeg';
  if (/\bparlons en\b/.test(key)) return '/programmes/parlons-en.jpeg';
  if (/\b120 minutes\b|\bcent vingt minutes\b/.test(key)) return '/programmes/120-minutes.jpeg';
  if (/\brestez avec l actu\b/.test(key)) return '/programmes/restez-avec-lactu.jpeg';
  if (/\bmid info\b/.test(key)) return '/programmes/mid-info.jpeg';
  if (/\b12 45\b|\binfo du week\b/.test(key)) return '/programmes/le-1245.jpeg';
  return undefined;
}
