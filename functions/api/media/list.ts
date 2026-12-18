export const onRequestGet = async ({ env }): Promise<Response> => {
  const lwsUrl = env.LWS_EDITORIAL_API_URL;
  if (!lwsUrl) {
    return Response.json({ items: [], total: 0 });
  }
  try {
    const res = await fetch(lwsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operation: 'media.list',
        data: { page: 1, pageSize: 100 }
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return Response.json({ items: [], total: 0 });
    const data = await res.json();
    return Response.json({ items: data.items ?? [], total: data.total ?? 0 });
  } catch {
    return Response.json({ items: [], total: 0 });
  }
};
