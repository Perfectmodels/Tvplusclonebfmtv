import PersonalProfileForm from '../../../components/account/PersonalProfileForm';
import {getProfile} from '../../../lib/auth/server';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function ProfilePage(){const profile=await getProfile();if(!profile)redirect('/connexion');return <div className="v2-newsroom-page"><header className="v2-newsroom-page-header"><div><p className="v2-newsroom-eyebrow">ESPACE PERSONNEL</p><h1>Mon profil</h1><p>Personnalisez votre identité professionnelle sur TV+ Afrique.</p></div></header><PersonalProfileForm profile={profile}/></div>}