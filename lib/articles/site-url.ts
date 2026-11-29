import 'server-only';

/** Origine publique unique : les previews et variables historiques ne doivent pas modifier le référencement. */
export function canonicalSiteUrl(): string {
  return 'https://tvplusafrique.com';
}

export async function getSiteUrl(): Promise<string> {
  return canonicalSiteUrl();
}
