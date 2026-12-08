'use client';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import type {BriefStory} from '../lib/editorial/public-assistant';
const Context=createContext<{stories:BriefStory[];setStories:(stories:BriefStory[])=>void}|null>(null);
export function AssistantBriefProvider({children}:{children:ReactNode}){
 const [stories,setStories]=useState<BriefStory[]>([]);
 return <Context.Provider value={{stories,setStories}}>{children}</Context.Provider>;
}
export function useAssistantBrief(){const c=useContext(Context);const path=usePathname();return path==='/'?c?.stories??[]:[];}
export function HomepageAssistantBrief({stories}:{stories:BriefStory[]}){
 const setStories=useContext(Context)?.setStories;
 useEffect(()=>{setStories?.(stories);return()=>setStories?.([]);},[setStories,stories]);
 return null;
}
