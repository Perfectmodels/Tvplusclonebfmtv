import Breadcrumb from '../../components/Breadcrumb';
import PublicContribution from '../../components/PublicContribution';
export default function ContactsPage(){return <main className="shell listing-page"><Breadcrumb items={[{label:'Accueil',href:'/'},{label:'Contact'}]}/><h1 className="page-title">Contacter la rédaction</h1><p className="page-intro">Préparez votre message puis confirmez son envoi dans WhatsApp.</p><PublicContribution number="24162196433"/></main>;}
