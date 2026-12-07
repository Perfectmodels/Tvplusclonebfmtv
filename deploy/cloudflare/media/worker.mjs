// Public article covers only. Private bucket, read-only HTTP surface.
const valid = /^article-covers\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.webp$/;
export default {
  async fetch(request, env) {
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    let key; try { key=decodeURIComponent(new URL(request.url).pathname.slice(1)); } catch { return new Response(null,{status:400}); }
    if (!valid.test(key)) return new Response(null,{status:404});
    const object=await env.MEDIA.get(key);
    if (!object) return new Response(null,{status:404});
    const headers=new Headers({'Content-Type':'image/webp','Cache-Control':'public, max-age=86400','ETag':object.httpEtag,'X-Content-Type-Options':'nosniff','Content-Length':String(object.size)});
    if (request.headers.get('If-None-Match')===object.httpEtag) { headers.delete('Content-Length'); return new Response(null,{status:304,headers}); }
    return new Response(request.method==='HEAD'?null:object.body,{headers});
  }
};
