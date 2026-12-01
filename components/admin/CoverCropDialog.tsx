'use client';
import {useEffect,useRef,useState} from 'react';
import Cropper,{type Area,type Point} from 'react-easy-crop';
import {Crop,RotateCcw,X,Check,ZoomIn} from 'lucide-react';

const MAX_SERVER_SOURCE_BYTES = 4 * 1024 * 1024;
const MAX_COVER_BYTES = 1024 * 1024;

export type CropSource = {
  name: string;
  alt: string;
  credit?: string;
  caption?: string;
} & ({file: File; mediaId?: never} | {file?: never; mediaId: string; url: string});

async function canDecode(url: string) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => true, () => false);
}

export default function CoverCropDialog({source,busy,onClose,onApply}:{source:CropSource;busy:boolean;onClose:()=>void;onApply:(file:File)=>Promise<void>}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [crop,setCrop]=useState<Point>({x:0,y:0}),[zoom,setZoom]=useState(1),[area,setArea]=useState<Area|null>(null),[error,setError]=useState(''),[processing,setProcessing]=useState(false),[src,setSrc]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close()},[]);

 useEffect(() => {
   const controller = new AbortController();
   const { signal } = controller;
   let objectUrl = '';
   const endpoint = '/api/admin-v2/media/crop-source';

   async function load() {
     let response: Response;
     if (source.file) {
       objectUrl = URL.createObjectURL(source.file);
       if (await canDecode(objectUrl)) {
         if (!signal.aborted) setSrc(objectUrl);
         return;
       }
       if (signal.aborted) return;
       URL.revokeObjectURL(objectUrl);
       objectUrl = '';
       if (source.file.size > MAX_SERVER_SOURCE_BYTES) {
         throw new Error('Ce format nécessite une conversion. Exportez la photo en JPEG, PNG ou WebP, ou importez un original de 4 Mo maximum.');
       }
       const body = new FormData();
       body.set('file', source.file);
       response = await fetch(endpoint, { method: 'POST', body, signal });
     } else {
       response = await fetch(endpoint + '?id=' + encodeURIComponent(source.mediaId), { signal, cache: 'no-store' });
     }

     if (!response.ok) {
       const body = await response.json().catch(() => null);
       throw new Error(body?.error?.message ?? 'Impossible de préparer l’image pour le recadrage.');
     }
     const blob = await response.blob();
     if (signal.aborted) return;
     objectUrl = URL.createObjectURL(blob);
     if (!await canDecode(objectUrl)) throw new Error('L’aperçu de cette image est illisible.');
     if (!signal.aborted) setSrc(objectUrl);
   }

   void load().catch(error => {
     if (!signal.aborted) setError(error instanceof Error ? error.message : 'Image inaccessible.');
   }).finally(() => {
     if (!signal.aborted) setLoading(false);
   });

   return () => {
     controller.abort();
     if (objectUrl) URL.revokeObjectURL(objectUrl);
   };
 }, [source]);
 async function apply(){if(!area||!src||processing||busy)return;setProcessing(true);setError('');
 try{const image=new Image();image.src=src;await image.decode();const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Recadrage indisponible.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,630);ctx.drawImage(image,area.x,area.y,area.width,area.height,0,0,1200,630);
 let blob: Blob | null = null;
 for (const quality of [.88, .75, .6, .45]) {
   blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
   if (blob?.type === 'image/jpeg' && blob.size <= MAX_COVER_BYTES) break;
 }
 if (!blob || blob.type !== 'image/jpeg' || blob.size > MAX_COVER_BYTES) {
   throw new Error('Impossible de compresser cette image.');
 }
 const name = source.name.replace(/\.[^.]+$/, '') + '-couverture.jpg';
 await onApply(new File([blob], name, {type: blob.type}));
 }catch(e){setError(e instanceof Error?e.message:'Recadrage impossible.');}finally{setProcessing(false)}}
 const disabled=busy||processing;
 return <dialog ref={dialog} className="v2-cover-crop-dialog" aria-labelledby="cover-crop-title" onCancel={e=>{e.preventDefault();if(!disabled)onClose()}}>
 <header className="v2-cover-crop-header"><span className="v2-cover-crop-icon"><Crop size={22}/></span><div><h2 id="cover-crop-title">Ajuster la couverture</h2><p>Déplacez la photo et ajustez le zoom pour choisir la zone visible.</p></div><button type="button" className="v2-cover-crop-close" disabled={disabled} onClick={onClose} aria-label="Fermer"><X size={20}/></button></header>
 <div className="v2-cover-crop-body">
 <div className="v2-cover-crop-stage">{src?<Cropper image={src} crop={crop} zoom={zoom} aspect={1200/630} minZoom={1} maxZoom={3} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_,pixels)=>setArea(pixels)} cropShape="rect" showGrid/>:<p>{loading?'Chargement de l’image…':'Image indisponible'}</p>}</div>
 <div className="v2-cover-crop-controls"><label><span><ZoomIn size={17}/> Zoom <strong>{Math.round(zoom*100)} %</strong></span><input type="range" min={1} max={3} step={.02} value={zoom} onChange={e=>setZoom(Number(e.target.value))} disabled={disabled||!src}/></label><button type="button" className="v2-compose-button secondary" disabled={disabled||!src} onClick={()=>{setZoom(1);setCrop({x:0,y:0})}}><RotateCcw size={16}/> Réinitialiser</button></div>
 <p className="v2-cover-crop-note">Format de sortie : 1200 × 630 px. Le cadre indique la zone conservée. Une nouvelle copie sera créée sans modifier le média déjà enregistré.</p>
 {error&&<p role="alert" className="v2-cover-crop-error">{error}</p>}
 </div><footer className="v2-cover-crop-footer"><button type="button" className="v2-compose-button secondary" disabled={disabled} onClick={onClose}>Annuler</button><button type="button" className="v2-compose-button primary" disabled={disabled||!area||!src} onClick={()=>void apply()}><Check size={17}/>{disabled?'Enregistrement…':'Appliquer le cadrage'}</button></footer>
 </dialog>
}
