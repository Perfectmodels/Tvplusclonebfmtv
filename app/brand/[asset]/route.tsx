import {ImageResponse} from 'next/og';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';

export const runtime='nodejs';
export const revalidate=86400;
export function generateStaticParams(){return [{asset:'social-v2.png'},{asset:'icon-v2.png'}]}
export async function GET(_req:Request,{params}:{params:Promise<{asset:string}>}){
 const {asset}=await params;
 if(!['social-v2.png','icon-v2.png'].includes(asset))return new Response(null,{status:404});
 const logo=await readFile(join(process.cwd(),'public','logo.png'));
 const icon=asset==='icon-v2.png';
 const image=await sharp(logo).resize(icon?440:590,icon?360:230,{fit:'contain',background:{r:255,g:255,b:255,alpha:0}}).png().toBuffer();
 const src='data:image/png;base64,'+image.toString('base64');
 const headers={'Cache-Control':'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'};
 if(icon)return new ImageResponse(<div style={{display:'flex',width:'100%',height:'100%',alignItems:'center',justifyContent:'center',background:'#fff'}}><img src={src} width={440} height={360} alt="TV+ Afrique"/></div>,{width:512,height:512,headers});
 return new ImageResponse(<div style={{display:'flex',width:'100%',height:'100%',flexDirection:'column',background:'#071a36',color:'#fff',fontFamily:'Arial',padding:'54px 70px',justifyContent:'space-between'}}>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><div style={{display:'flex',background:'#fff',borderRadius:18,padding:'12px 22px'}}><img src={src} width={590} height={230} alt="TV+ Afrique"/></div><div style={{display:'flex',fontWeight:700,fontSize:24,letterSpacing:3,borderLeft:'6px solid #e52436',paddingLeft:14}}>EN CONTINU</div></div>
 <div style={{display:'flex',flexDirection:'column',gap:16}}><div style={{display:'flex',fontSize:47,fontWeight:800,lineHeight:1.15}}>L’actualité du Gabon et de l’Afrique</div><div style={{display:'flex',fontSize:24,color:'#d6e4f6'}}>Information · Reportages · Décryptages · Direct</div></div>
 <div style={{display:'flex',borderTop:'2px solid #e52436',paddingTop:18,justifyContent:'space-between',fontSize:22,color:'#e5edf9'}}><span>www.tvplusafrique.com</span><span>TV+ AFRIQUE</span></div>
 </div>,{width:1200,height:630,headers});
}
