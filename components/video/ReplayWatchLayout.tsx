'use client';
import {useState,type ReactNode} from 'react';
import {Maximize2,Minimize2} from 'lucide-react';
export default function ReplayWatchLayout({children,sidebar}:{children:ReactNode;sidebar:ReactNode}){
 const [theater,setTheater]=useState(false);
 return <><div className="replay-watch-toolbar"><button type="button" aria-pressed={theater} onClick={()=>setTheater(v=>!v)}>{theater?<Minimize2 size={17}/>:<Maximize2 size={17}/>} {theater?'Vue standard':'Mode cinéma'}</button></div><div className={'replay-watch-layout'+(theater?' is-theater':'')}><div className="replay-watch-main">{children}</div>{sidebar}</div></>;
}
