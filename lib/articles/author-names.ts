const panfilAliases = new Set(['ebo', 'panfil ebo', 'panfil', 'pamphil ebo', 'pamphile ebo', 'pamphil']);

export function isPanfilEbo(name: string | null | undefined): boolean {
  return panfilAliases.has(name?.trim().replace(/\s+/g, ' ').toLowerCase() ?? '');
}

export function editorialAuthorName<T extends string | null | undefined>(name: T): T | 'Pamphil EBO' {
  return isPanfilEbo(name) ? 'Pamphil EBO' : name;
}
