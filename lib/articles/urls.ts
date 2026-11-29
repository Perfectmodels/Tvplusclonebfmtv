import type { Story } from '../data';

/** Adresse publique définitive d'un article : l'URL courte. */
export function articlePath(story: Pick<Story, 'slug' | 'shortId' | 'legacyId'>): string {
  if (story.legacyId && /^\d{1,7}$/.test(story.legacyId)) return `/a/${story.legacyId}`;
  return story.shortId ? `/a/${story.shortId}` : `/article/${story.slug}`;
}
