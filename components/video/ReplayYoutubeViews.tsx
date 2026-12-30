import {Eye} from 'lucide-react';
import type {YoutubeReplayViewSnapshot} from '../../lib/video/youtube-view-snapshot';

export default function ReplayYoutubeViews({snapshot}:{snapshot:YoutubeReplayViewSnapshot|null}){
 return <span className="replay-youtube-views" role="status" title={snapshot?'Donnée officielle YouTube du '+new Date(snapshot.updatedAt).toLocaleString('fr-FR',{timeZone:'Africa/Libreville'}):'Compteur officiel YouTube indisponible'}>
   <Eye size={16} aria-hidden="true"/>{snapshot?<>{snapshot.views.toLocaleString('fr-FR')} vue{snapshot.views!==1?'s':''} YouTube{snapshot.stale?' (dernière donnée connue)':''}</>:'Vues YouTube indisponibles'}
 </span>;
}
