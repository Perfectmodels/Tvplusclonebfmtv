'use client';
import {useState} from 'react';
import Image from 'next/image';
import TvPlusLogo from './TvPlusLogo';
const legacy=/^https:\/\/www\.tvplusafrique\.com\/admin\/img\/uploads\/posts\/[a-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i;
export default function SafeArticleImage({src,alt='',sizes,className,eager=false,optimize=false}:{src?:string|null;alt?:string;sizes?:string;className?:string;eager?:boolean;optimize?:boolean}){
 const source=src?.trim()||'';
 const [failed,setFailed]=useState<string|null>(null);
 const [raw,setRaw]=useState<string|null>(null);
 if(!source||failed===source)return <span className={['card-image-placeholder',className].filter(Boolean).join(' ')} aria-label="Illustration indisponible"><TvPlusLogo/></span>;
 const loading=eager?'eager':'lazy';
 const fetchPriority=eager?'high':undefined;
 if(optimize&&legacy.test(source)&&raw!==source)return <Image src={source} alt={alt} fill sizes={sizes||'100vw'} className={className} loading={loading} fetchPriority={fetchPriority} onError={()=>setRaw(source)}/>;
 return <img src={source} alt={alt} className={className} loading={loading} fetchPriority={fetchPriority} decoding="async" onError={()=>setFailed(source)}/>;
}