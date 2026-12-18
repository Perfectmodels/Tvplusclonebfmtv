'use client';
import {useEffect,useState} from 'react';
import {ThumbsUp} from 'lucide-react';
type Reaction={likes:number;liked:boolean};
export default function ReplayLike({episodeId}:{episodeId:string}){
 const [reaction,setReaction]=useState<Reaction|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();setReaction(null);setError('');
  fetch('/api/replays/likes?episodeId='+encodeURIComponent(episodeId),{cache:'no-store',signal:controller.signal})
   .then(async res=>{const json=await res.json();if(!res.ok)throw Error('Réactions indisponibles.');if(!controller.signal.aborted)setReaction(json.data);})
   .catch(()=>{if(!controller.signal.aborted)setError('Réactions indisponibles.');});
  return ()=>controller.abort();
 },[episodeId]);
 async function toggle(){
  if(!reaction||busy)return;
  setBusy(true);setError('');
  try{
   const res=await fetch('/api/replays/likes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({episodeId,liked:!reaction.liked})});
   const json=await res.json();if(!res.ok)throw Error(json.error?.message||'Réaction impossible.');
   setReaction(json.data);
  }catch(e){setError(e instanceof Error?e.message:'Réaction impossible.');}finally{setBusy(false);}
 }
 return <div className="replay-share" aria-label="Réaction au replay">
  <div className="replay-share-buttons"><button type="button" aria-pressed={reaction?.liked??false} disabled={!reaction||busy} onClick={()=>void toggle()}><ThumbsUp size={17} fill={reaction?.liked?'currentColor':'none'}/>{reaction?.liked?'Vous aimez':'J’aime'}{reaction&&' · '+reaction.likes.toLocaleString('fr-FR')}</button></div>
  {error&&<small role="status">{error}</small>}
 </div>;
}
