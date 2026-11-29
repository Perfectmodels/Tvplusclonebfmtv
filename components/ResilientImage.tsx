'use client';
import {useState,type ImgHTMLAttributes} from 'react';
type Props=Omit<ImgHTMLAttributes<HTMLImageElement>,'src'|'onError'>&{src?:string|null;backup?:string|null;fallback?:'logo'|'hide'};
function safe(value?:string|null){const s=value?.trim();if(!s)return '';if(s.startsWith('/')&&!s.startsWith('//')&&!s.includes('\\'))return s;try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export default function ResilientImage({src,backup,fallback='logo',alt='',style,...props}:Props){
 const sources=Array.from(new Set([safe(src),safe(backup)].filter(Boolean)));
 const signature=sources.join('\n');
 return <Attempt key={signature+'|'+fallback} sources={sources} fallback={fallback} alt={alt} style={style} {...props}/>;
}
function Attempt({sources,fallback,alt,style,...props}:Omit<Props,'src'|'backup'>&{sources:string[]}){
 const [index,setIndex]=useState(0);
 const current=sources[index];
 if(!current&&fallback==='hide')return null;
 if(index>sources.length)return null;
 const missing=!current;
 return <img {...props} key={current||'fallback'} src={current||'/logo.png'} alt={missing?(alt?'Image indisponible — TV+ Afrique':''):alt} style={missing?{...style,objectFit:'contain',backgroundColor:'#edf2f8'}:style} data-image-fallback={missing?'true':undefined} referrerPolicy="strict-origin-when-cross-origin" onError={()=>setIndex(i=>i+1)}/>;
}
