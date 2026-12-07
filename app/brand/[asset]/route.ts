import sharp from 'sharp';
import { officialLogoBase64 } from '../../../lib/brand/official-logo';

export const runtime = 'nodejs';
export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return ['icon-v2.png','social-v2.png','icon-v3.png','social-v3.png','icon-v4.png','social-v4.png'].map(asset => ({asset}));
}

export async function GET(_request: Request, {params}: {params: Promise<{asset: string}>}) {
  const {asset} = await params;
  const isSocial = /^social-v[234]\.png$/.test(asset);
  if (!isSocial && !/^icon-v[234]\.png$/.test(asset)) return new Response(null, {status:404});
  const source = Buffer.from(officialLogoBase64, 'base64');
  const logo = await sharp(source).resize(isSocial ? 570 : 512, isSocial ? 570 : 512, {
    fit:'contain', background:'#ffffff'
  }).png().toBuffer();
  const png = isSocial ? await sharp({create:{width:1200,height:630,channels:3,background:'#ffffff'}})
    .composite([{input:logo,gravity:'centre'}]).png().toBuffer() : logo;
  return new Response(new Uint8Array(png), {headers:{
    'Content-Type':'image/png',
    'Cache-Control':/-(v3|v4)\.png$/.test(asset) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
  }});
}
