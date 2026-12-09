'use client';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function AdminSectionError({error,reset}:{error:Error & {digest?:string};reset:()=>void}){
 return <div className="v2-newsroom-page">
   <section className="v2-dashboard-panel nr-error-panel" role="alert">
    <AlertTriangle size={28} aria-hidden="true"/>
    <h1>Cette section est momentanément indisponible</h1>
    <p>Une erreur est survenue lors du chargement. Vos données ne sont pas supprimées. Réessayez ou revenez à votre espace.</p>
    {error.digest&&<small>Référence technique : {error.digest}</small>}
    <div className="v2-actions"><button type="button" className="admin-btn admin-btn-primary" onClick={reset}><RefreshCw size={16}/> Réessayer</button><Link className="admin-btn admin-btn-ghost" href="/admin-v2">Tableau de bord</Link></div>
   </section>
 </div>;
}
