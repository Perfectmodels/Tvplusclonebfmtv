export const REPORT_DAY = 86400000;
export const REPORT_HOUR = 3600000;
export function reportDay(value: string | number) {
  return new Date(new Date(value).getTime()+REPORT_HOUR).toISOString().slice(0,10);
}
export function reportPeriod(days:number,now:Date){
  if(![7,30,90].includes(days))throw new RangeError('Période invalide');
  const today=Date.parse(reportDay(now.getTime())+'T00:00:00+01:00');
  const start=new Date(today-(days-1)*REPORT_DAY).toISOString();
  return {start,end:now.toISOString(),keys:Array.from({length:days},(_,i)=>reportDay(Date.parse(start)+i*REPORT_DAY))};
}
export function reportCountries(codes:unknown,primary:string|null){
  const normalize=(value:unknown)=>typeof value==='string'?value.trim().toUpperCase():'';
  const selected=(Array.isArray(codes)?codes:[]).map(normalize).filter(code=>/^[A-Z]{2}$/.test(code));
  const fallback=normalize(primary);
  return Array.from(new Set(selected.length?selected:/^[A-Z]{2}$/.test(fallback)?[fallback]:[]));
}
export function reportCsvCell(value:unknown){
  let s=String(value??'');
  if(typeof value!=='number' && (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
export function reportSearchPattern(search:string){
  const term=search.trim().slice(0,100).replace(/[%_*]/g,'');
  if(!term.trim())return '';
  return '%'+term+'%';
}
export function postgrestQuoted(value:string){
  return '"'+value.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';
}
