import { put } from '@vercel/blob';
import { z } from 'zod';

export const onRequestPost = async ({ request, env }): Promise<Response> => {
  const blobToken = env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) {
    return Response.json({ error: 'Stockage des médias non configuré.' }, { status: 503 });
  }

  const formData = await request.formData();
  const file = formData.get('file');
  if (!(file instanceof File)) {
    return Response.json({ error: 'Aucun fichier reçu.' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const filename = `media/${crypto.randomUUID()}.${file.name.split('.').pop()}`;

  try {
    const blob = await put(filename, bytes, {
      access: 'public',
      token: blobToken,
      contentType: file.type,
      cacheControlMaxAge: 31_536_000,
    });
    return Response.json({
      id: crypto.randomUUID(),
      public_url: blob.url,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: bytes.length,
    }, { status: 201 });
  } catch {
    return Response.json({ error: 'Envoi vers le stockage impossible.' }, { status: 503 });
  }
};
