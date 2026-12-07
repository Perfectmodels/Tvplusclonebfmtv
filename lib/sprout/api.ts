import 'server-only';
import { ApiError } from '../api/response';

/**
 * Client serveur de la médiathèque Sprout Video.
 * La clé API ne quitte jamais le serveur : les téléversements navigateur
 * utilisent un jeton à usage unique généré ici.
 */
const DEFAULT_BASE = 'https://api.sproutvideo.com/v1';
const UPLOAD_URL = 'https://api.sproutvideo.com/v1/videos';

export const SPROUT_VIDEO_ID = /^[A-Za-z0-9]{8,40}$/;
export const SPROUT_PRIVACY = { private: 0, password: 1, public: 2 } as const;
export type SproutPrivacy = (typeof SPROUT_PRIVACY)[keyof typeof SPROUT_PRIVACY];

export type SproutVideoState = 'inspecting' | 'processing' | 'deployed' | 'failed';

export type SproutVideoView = {
  id: string;
  title: string;
  description: string;
  state: SproutVideoState;
  progress: number;
  duration: number | null;
  width: number | null;
  height: number | null;
  privacy: number;
  plays: number;
  createdAt: string | null;
  updatedAt: string | null;
  thumbnail: string;
  posterFrames: string[];
  selectedPosterFrame: number;
  embedUrl: string;
  embedCode: string;
  securityToken: string;
  tags: string[];
  folderId: string | null;
  sourceVideoFileSize: number | null;
};

type SproutAssets = {
  videos?: Record<string, string | null> | null;
  thumbnails?: string[] | null;
  poster_frames?: string[] | null;
};

type SproutRawVideo = {
  id?: string | null;
  title?: string | null;
  description?: string | null;
  state?: string | null;
  progress?: number | null;
  duration?: number | null;
  width?: number | null;
  height?: number | null;
  privacy?: number | null;
  plays?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  embed_code?: string | null;
  security_token?: string | null;
  tags?: string[] | null;
  folder_id?: string | null;
  source_video_file_size?: number | null;
  selected_poster_frame_number?: number | null;
  assets?: SproutAssets | null;
};

type SproutVideoList = {
  total?: number;
  next_page?: string | null;
  previous_page?: string | null;
  videos?: SproutRawVideo[] | null;
};

type SproutUploadToken = {
  token?: string;
  expires_at?: string;
  seconds_valid?: number;
};

export type SproutListResult = {
  items: SproutVideoView[];
  total: number;
  page: number;
  pageSize: number;
};

export type SproutStats = {
  total: number;
  deployed: number;
  processing: number;
  failed: number;
};

export function sproutConfigured(): boolean {
  return Boolean(process.env.SPROUTVIDEO_API_KEY?.trim());
}

export function requireSproutConfig() {
  if (!sproutConfigured()) {
    throw new ApiError(
      'La médiathèque vidéo n’est pas encore configurée. Ajoutez SPROUTVIDEO_API_KEY aux variables d’environnement Vercel, puis redéployez.',
      503,
      'UNAVAILABLE',
    );
  }
}

function baseUrl() {
  return (process.env.SPROUTVIDEO_API_BASE || DEFAULT_BASE).replace(/\/+$/, '');
}

function friendlyHttpError(status: number, body: string): ApiError {
  const detail = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
  if (status === 401 || status === 403) {
    return new ApiError(
      'Sprout Video a refusé la clé API. Vérifiez SPROUTVIDEO_API_KEY dans les variables d’environnement.',
      502,
      'UNAVAILABLE',
    );
  }
  if (status === 404) return new ApiError('Vidéo introuvable sur Sprout Video.', 404, 'NOT_FOUND');
  if (status === 413) {
    return new ApiError('Fichier trop volumineux pour votre offre Sprout Video.', 413, 'BAD_REQUEST');
  }
  if (status === 415) {
    return new ApiError(
      'Format vidéo non pris en charge par Sprout Video. Utilisez MP4, MOV, WebM, AVI, MKV ou MPEG.',
      415,
      'BAD_REQUEST',
    );
  }
  if (status === 429) {
    return new ApiError(
      'Sprout Video limite temporairement les requêtes. Réessayez dans une minute.',
      503,
      'RATE_LIMITED',
    );
  }
  return new ApiError(
    detail ? `Sprout Video : ${detail}` : 'Sprout Video n’a pas pu traiter la demande.',
    502,
    'UNAVAILABLE',
  );
}

async function sproutRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  requireSproutConfig();
  const headers = new Headers(init.headers);
  headers.set('SproutVideo-Api-Key', process.env.SPROUTVIDEO_API_KEY!.trim());
  headers.set('Accept', 'application/json');
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(baseUrl() + path, {
      ...init,
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError(
      'Sprout Video est injoignable pour le moment. Vérifiez la connexion puis réessayez.',
      502,
      'UNAVAILABLE',
    );
  }

  if (!response.ok) {
    throw friendlyHttpError(response.status, await response.text().catch(() => ''));
  }
  if (response.status === 204) return undefined as T;
  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError('Réponse illisible de Sprout Video.', 502, 'UNAVAILABLE');
  }
}

function cleanState(value: string | null | undefined): SproutVideoState {
  const state = (value || '').toLowerCase();
  if (state === 'deployed' || state === 'failed' || state === 'processing' || state === 'inspecting') {
    return state;
  }
  return 'inspecting';
}

function safeUrl(value: string | null | undefined): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function safeList(values: string[] | null | undefined): string[] {
  return Array.isArray(values) ? values.map(safeUrl).filter(Boolean) : [];
}

export function sproutEmbedUrl(id: string, token: string | null | undefined): string {
  if (!SPROUT_VIDEO_ID.test(id) || !token) return '';
  return `https://videos.sproutvideo.com/embed/${id}/${encodeURIComponent(token)}`;
}

export function toSproutVideoView(raw: SproutRawVideo): SproutVideoView {
  const id = String(raw.id || '');
  const posterFrames = safeList(raw.assets?.poster_frames);
  const thumbnails = safeList(raw.assets?.thumbnails);
  const selected = Number.isInteger(raw.selected_poster_frame_number)
    ? Number(raw.selected_poster_frame_number)
    : 0;
  const thumbnail =
    posterFrames[selected] ||
    posterFrames[0] ||
    thumbnails[0] ||
    '';
  const securityToken = String(raw.security_token || '');

  return {
    id,
    title: String(raw.title || 'Vidéo sans titre'),
    description: String(raw.description || ''),
    state: cleanState(raw.state),
    progress: Math.max(0, Math.min(100, Number(raw.progress) || 0)),
    duration: Number.isFinite(Number(raw.duration)) ? Number(raw.duration) : null,
    width: Number.isFinite(Number(raw.width)) ? Number(raw.width) : null,
    height: Number.isFinite(Number(raw.height)) ? Number(raw.height) : null,
    privacy: Number.isInteger(raw.privacy) ? Number(raw.privacy) : 2,
    plays: Math.max(0, Number(raw.plays) || 0),
    createdAt: raw.created_at || null,
    updatedAt: raw.updated_at || null,
    thumbnail,
    posterFrames,
    selectedPosterFrame: selected,
    embedUrl: sproutEmbedUrl(id, securityToken),
    embedCode: String(raw.embed_code || ''),
    securityToken,
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    folderId: raw.folder_id ? String(raw.folder_id) : null,
    sourceVideoFileSize:
      raw.source_video_file_size && Number(raw.source_video_file_size) > 0
        ? Number(raw.source_video_file_size)
        : null,
  };
}

function stateQuery(state?: string) {
  const allowed = new Set(['inspecting', 'processing', 'deployed', 'failed']);
  return state && allowed.has(state) ? `&state=${state}` : '';
}

/** Liste paginée. La recherche balaie jusqu’à 1 000 vidéos récentes côté serveur. */
export async function listSproutVideos(input: {
  page: number;
  pageSize: number;
  query?: string;
  state?: string;
}): Promise<SproutListResult> {
  const page = Math.max(1, input.page);
  const pageSize = Math.max(1, Math.min(48, input.pageSize));
  const query = (input.query || '').trim().toLowerCase();

  if (query) {
    const first = await sproutRequest<SproutVideoList>(
      `/videos?page=1&per_page=100&order_by=created_at&order_dir=desc${stateQuery(input.state)}`,
    );
    const all: SproutRawVideo[] = [...(first.videos || [])];
    const pageCount = Math.min(10, Math.ceil((first.total || all.length) / 100));
    if (pageCount > 1) {
      const rest = await Promise.all(
        Array.from({ length: pageCount - 1 }, (_, index) =>
          sproutRequest<SproutVideoList>(
            `/videos?page=${index + 2}&per_page=100&order_by=created_at&order_dir=desc${stateQuery(input.state)}`,
          ),
        ),
      );
      for (const result of rest) all.push(...(result.videos || []));
    }
    const matches = all.filter((video) =>
      `${video.title || ''} ${video.description || ''}`.toLowerCase().includes(query),
    );
    const start = (page - 1) * pageSize;
    return {
      items: matches.slice(start, start + pageSize).map(toSproutVideoView),
      total: matches.length,
      page,
      pageSize,
    };
  }

  const result = await sproutRequest<SproutVideoList>(
    `/videos?page=${page}&per_page=${pageSize}&order_by=created_at&order_dir=desc${stateQuery(input.state)}`,
  );
  return {
    items: (result.videos || []).map(toSproutVideoView),
    total: Number(result.total) || 0,
    page,
    pageSize,
  };
}

export async function getSproutVideo(id: string): Promise<SproutVideoView> {
  if (!SPROUT_VIDEO_ID.test(id)) throw new ApiError('Identifiant de vidéo invalide.', 400);
  return toSproutVideoView(await sproutRequest<SproutRawVideo>(`/videos/${id}`));
}

export async function getSproutStats(): Promise<SproutStats> {
  const count = async (state?: string) => {
    const result = await sproutRequest<SproutVideoList>(
      `/videos?page=1&per_page=1${state ? `&state=${state}` : ''}`,
    );
    return Number(result.total) || 0;
  };
  const [total, deployed, processing, failed] = await Promise.all([
    count(),
    count('deployed'),
    count('processing'),
    count('failed'),
  ]);
  return { total, deployed, processing, failed };
}

export async function createSproutUploadToken(input: {
  title: string;
  description: string;
  privacy: number;
  password?: string;
}): Promise<{ token: string; expiresAt: string | null; uploadUrl: string }> {
  const presetValues: Record<string, unknown> = {
    title: input.title,
    description: input.description,
    privacy: input.privacy,
  };
  if (input.privacy === SPROUT_PRIVACY.password) {
    presetValues.password = input.password || '';
    presetValues.prefers_embed_password = true;
  }
  const result = await sproutRequest<SproutUploadToken>('/upload_tokens', {
    method: 'POST',
    body: JSON.stringify({
      seconds_valid: 21_600,
      allowed_inputs: [
        'source_video',
        'title',
        'description',
        'privacy',
        'password',
        'prefers_embed_password',
      ],
      preset_values: presetValues,
    }),
  });
  if (!result.token) throw new ApiError('Sprout Video n’a pas fourni de jeton de téléversement.', 502, 'UNAVAILABLE');
  return {
    token: result.token,
    expiresAt: result.expires_at || null,
    uploadUrl: UPLOAD_URL,
  };
}

export async function updateSproutVideo(
  id: string,
  input: {
    title?: string;
    description?: string;
    privacy?: number;
    password?: string | null;
    posterframeNumber?: number;
  },
): Promise<SproutVideoView> {
  if (!SPROUT_VIDEO_ID.test(id)) throw new ApiError('Identifiant de vidéo invalide.', 400);
  const body: Record<string, unknown> = {};
  if (input.title !== undefined) body.title = input.title;
  if (input.description !== undefined) body.description = input.description;
  if (input.privacy !== undefined) body.privacy = input.privacy;
  if (input.password !== undefined) body.password = input.password;
  if (input.posterframeNumber !== undefined) body.posterframe_number = input.posterframeNumber;
  if (!Object.keys(body).length) throw new ApiError('Aucune modification à enregistrer.', 400);
  return toSproutVideoView(
    await sproutRequest<SproutRawVideo>(`/videos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  );
}

export async function deleteSproutVideo(id: string): Promise<void> {
  if (!SPROUT_VIDEO_ID.test(id)) throw new ApiError('Identifiant de vidéo invalide.', 400);
  await sproutRequest<SproutRawVideo>(`/videos/${id}`, { method: 'DELETE' });
}

export async function uploadSproutPoster(id: string, file: File): Promise<SproutVideoView> {
  if (!SPROUT_VIDEO_ID.test(id)) throw new ApiError('Identifiant de vidéo invalide.', 400);
  const form = new FormData();
  form.append('custom_poster_frame', file, file.name || 'poster.jpg');
  return toSproutVideoView(
    await sproutRequest<SproutRawVideo>(`/videos/${id}`, { method: 'PUT', body: form }),
  );
}
