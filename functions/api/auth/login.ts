export const onRequestGet = async ({ env }): Promise<Response> => {
  return Response.json({ error: 'Authentification non disponible sur Cloudflare Workers sans @supabase/ssr.' }, { status: 501 });
};

export const onRequestPost = async ({ env }): Promise<Response> => {
  return Response.json({ error: 'Authentification non disponible sur Cloudflare Workers sans @supabase/ssr.' }, { status: 501 });
};
