/** Stable public replay URL. Fall back to the historical UUID URL for old data. */
export function isReplayShortCode(value:string):boolean{return /^[0-9a-f]{8}$/.test(value);}
export function replayPath(episode:{id:string;shortCode?:string|null;short_code?:string|null}):string{
 const code=episode.shortCode??episode.short_code;
 return code&&isReplayShortCode(code)?'/r/'+code:'/replays/'+encodeURIComponent(episode.id);
}
