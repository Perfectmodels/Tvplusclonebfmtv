import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { officialLogoBase64 } from '../../../lib/brand/official-logo';
import { isPublicBlobHost } from '../../../lib/media-url';
import { getArticleByShortId } from '../../../lib/db/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const cacheHeaders={'Cache-Control':'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'};
const size = { width: 1200, height: 630 };

type Props = { params: Promise<{shortId: string}> };

// Seuls les hébergeurs effectivement employés par notre médiathèque sont interrogés.
async function getCoverImage(url: string): Promise<string | undefined> {
  try {
    const target = new URL(url);
    const host = target.hostname.toLowerCase();
    const allowed = host === 'i.ibb.co' || host.endsWith('.supabase.co')
      || host.endsWith('.supabase.in') || host === 'images.unsplash.com' || isPublicBlobHost(host);
    if (target.protocol !== 'https:' || !allowed) return;
    const response = await fetch(target.toString(), {
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 3600 },
    });
    if (!response.ok) return;
    const type = response.headers.get('content-type') || '';
    if (!/^image\/(jpeg|png|webp|avif)/i.test(type)) return;
    const declared=Number(response.headers.get('content-length')||0);if(declared>4_500_000){await response.body?.cancel();return;}
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > 4_500_000) return;
    const small=await sharp(bytes,{limitInputPixels:20000000}).rotate().resize(1200,630,{fit:'cover'}).jpeg({quality:76}).toBuffer();
    return 'data:image/jpeg;base64,'+small.toString('base64');
  } catch {
    return;
  }
}

export async function GET(request: Request, { params }: Props) {
 try{
  const { shortId } = await params;
  if(!/^[A-Za-z0-9_-]{1,120}$/.test(shortId))return new Response(null,{status:404});
  const { item } = await getArticleByShortId(shortId);
  if(!item)return new Response(null,{status:404,headers:{'Cache-Control':'public, s-maxage=60'}});
  const photo = item?.image ? await getCoverImage(item.image) : undefined;
  const logo = 'data:image/png;base64,' + (await sharp(Buffer.from(officialLogoBase64,'base64')).resize(96,96,{fit:'contain',background:'#ffffff'}).png().toBuffer()).toString('base64');
  const headline = (item?.title ?? 'L’actualité du Gabon et de l’Afrique').trim();
  const summary = (item?.seoDescription || item?.chapter || item?.summary || '')
    .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const category = (item?.category || 'Actualité').toLocaleUpperCase('fr-FR');

  const image=new ImageResponse(
    <div style={{
      width: '100%', height: '100%', display: 'flex', position: 'relative',
      backgroundColor: '#071d3a', color: '#fff', fontFamily: 'Arial, sans-serif',
      overflow: 'hidden',
    }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" style={{
          position: 'absolute', left: 0, top: 0, width: '100%', height: '100%',
          objectFit: 'cover',
        }} />
      ) : null}
      <div style={{
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
        background: 'linear-gradient(90deg, #04172e 0%, rgba(4,23,46,.97) 16%, rgba(4,23,46,.88) 34%, rgba(4,23,46,.53) 52%, rgba(4,23,46,0) 70%)',
        display: 'flex',
      }} />
      <div style={{
        position: 'absolute', inset: 0, padding: '54px 56px 43px', display: 'flex',
        flexDirection: 'column', justifyContent: 'space-between', width: 730,
      }}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <img src={logo} alt="" width={72} height={72} style={{borderRadius:36}} />
          <div style={{display:'flex',fontWeight:900,fontSize:30,letterSpacing:-1}}>TV+ AFRIQUE</div>
        </div>
        <div style={{display:'flex',flexDirection:'column',alignItems:'flex-start'}}>
          <div style={{display:'flex',background:'#d51c38',borderRadius:3,padding:'11px 16px',
            fontWeight:800,fontSize:18,letterSpacing:2,marginBottom:20}}>
            {category.slice(0,30)}
          </div>
          <div style={{
            display:'flex',fontSize:headline.length>95?37:44,fontWeight:900,lineHeight:1.08,
            letterSpacing:-1.5, maxWidth:645, marginBottom:19,
          }}>{headline.length>130?headline.slice(0,127).trimEnd()+'…':headline}</div>
          <div style={{
            display:'flex',fontSize:22,lineHeight:1.32,color:'#d9e3f2',maxWidth:600,
          }}>{summary.length>155?summary.slice(0,152).trimEnd()+'…':summary}</div>
        </div>
        <div style={{display:'flex',height:4,width:106,background:'#e52436',borderRadius:2}} />
      </div>
      <div style={{
        position:'absolute',right:0,bottom:0,width:260,height:10,background:'#e52436',
        display:'flex',
      }} />
    </div>,
    { ...size, headers: cacheHeaders },
  );
  const bytes=await image.arrayBuffer();
  return new Response(bytes,{headers:{...cacheHeaders,'Content-Type':'image/png'}});
 }catch{return new Response(null,{status:302,headers:{Location:new URL('/brand/social-v4.png',request.url).toString(),'Cache-Control':'public, s-maxage=300'}});}
}
