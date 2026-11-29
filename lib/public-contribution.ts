export const contributionTypes=[
 {id:'temoignage',label:'Témoignage',heading:'TÉMOIGNAGE',hint:'Racontez ce que vous avez vécu ou observé.'},
 {id:'signalement',label:'Signalement',heading:'SIGNALEMENT',hint:'Décrivez les faits, le lieu et le moment, sans publier de données sensibles.'},
 {id:'avis',label:'Avis',heading:'AVIS',hint:'Partagez votre opinion ou une suggestion à la rédaction.'},
] as const;
export type ContributionType=typeof contributionTypes[number]['id'];
export function unicodeBold(value:string):string{
 return Array.from(value.normalize('NFD'),c=>{const n=c.codePointAt(0)!;if(n>=65&&n<=90)return String.fromCodePoint(0x1D400+n-65);if(n>=97&&n<=122)return String.fromCodePoint(0x1D41A+n-97);if(n>=48&&n<=57)return String.fromCodePoint(0x1D7CE+n-48);return c;}).join('');
}
const line=(value:string,max:number)=>value.trim().replace(/[\r\n\t]+/g,' ').slice(0,max);
export function contributionMessage({type,name,place,subject,message}:{type:ContributionType;name:string;place:string;subject:string;message:string}):string{
 const category=contributionTypes.find(t=>t.id===type);
 if(!category)throw Error('Type de contribution inconnu.');
 return [unicodeBold('TV+ AFRIQUE | '+category.heading),'',unicodeBold('Objet :')+' '+line(subject,100),...(name.trim()?[unicodeBold('Nom :')+' '+line(name,80)]:[]),...(place.trim()?[unicodeBold('Lieu :')+' '+line(place,100)]:[]),'',unicodeBold('Message :'),message.trim().slice(0,900),'', 'Contribution transmise depuis le site TV+ Afrique.'].join('\n');
}
export function contributionUrl(number:string,message:string):string{
 if(!/^[1-9]\d{7,14}$/.test(number))throw Error('Contact WhatsApp indisponible.');
 return 'https://wa.me/'+number+'?text='+encodeURIComponent(message);
}
