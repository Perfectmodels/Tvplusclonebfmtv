export const placements=['after-hero','after-feed','after-live','after-selection','before-newsletter'] as const;
export type Placement=typeof placements[number];
export type Ad={id:string;imageUrl:string;mobileImageUrl?:string;href:string;alt:string;advertiser:string;startsAt?:string|null;endsAt?:string|null};
export const placementLabels=['Après la Une et le fil actu','Premier tiers des rubriques','Milieu de la page','Après la sélection','Avant la newsletter'] as const;
export function adAsset(value:string){
 return value.replace(/^https:\/\/tvplusv2\.vercel\.app(\/ads\/campagne-[1-5]-[1-5]\.svg)$/i,'$1');
}
export function imageUrlAllowed(value:string){
 if(!value)return true;
 if(/^\/(?!\/)[^\\\s?#]+$/.test(value))return true;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
}
export function targetUrlAllowed(value:string){
 if(!value)return true;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
}
export function mobileAsset(image:string,explicit?:string){
 if(explicit&&imageUrlAllowed(explicit))return adAsset(explicit);
 const m=/^\/ads\/campagne-([1-5])-([1-5])\.svg$/i.exec(adAsset(image));
 return m?'/ads/mobile/campagne-'+m[1]+'-'+m[2]+'.svg':'';
}
export function inCampaignWindow(start:string|null|undefined,end:string|null|undefined,now=Date.now()){
 return (!start||(Number.isFinite(Date.parse(start))&&Date.parse(start)<=now))&&(!end||(Number.isFinite(Date.parse(end))&&Date.parse(end)>now));
}
/** Distinct, editorially separated insertion positions for the two mid-page banners. */
export function middleAdPositions(count:number):[number,number]{
 return count>=2?[Math.max(1,Math.floor(count/3)),Math.min(count,Math.max(Math.floor(count/3)+1,Math.ceil(count*2/3)))]:[0,0];
}
