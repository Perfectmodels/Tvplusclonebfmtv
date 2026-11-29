'use client';
import {useState,type ImgHTMLAttributes} from 'react';
type Props=Omit<ImgHTMLAttributes<HTMLImageElement>,'src'|'onError'>&{src?:string|null;backup?:string|null;imageWidth?:256|640|1080;fallback?:'logo'|'hide'};
const legacy=/^https:\/\/www\.tvplusafrique\.com\/admin\/img\/uploads\/posts\/[a-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i;
function candidates(src:string|undefined|null,width:number){
 const s=src?.trim();if(!s)return [];
 return legacy.test(s)?['/_next/image?url='+encodeURIComponent(s)+'&w='+width+'&q=75',s]:[s];
}
export default function LegacyCoverImage({src,backup,imageWidth=640,fallback='logo',...props}:Props){
 const urls=Array.from(new Set([...candidates(src,imageWidth),...candidates(backup,imageWidth)]));
 return <Cover key={urls.join('|')} urls={urls} fallback={fallback} {...props}/>;
}
function Cover({urls,fallback,style,alt='',...props}:Omit<Props,'src'|'backup'|'imageWidth'>&{urls:string[]}){
 const [index,setIndex]=useState(0);
 if(index>urls.length||(!urls[index]&&fallback==='hide'))return null;
 const missing=!urls[index];
 return <img {...props} src={urls[index]||'/logo.png'} alt={missing?(alt?'Visuel indisponible — TV+ Afrique':''):alt} style={missing?{...style,objectFit:'contain',backgroundColor:'#edf2f8'}:style} onError={()=>setIndex(i=>i+1)}/>;
}
