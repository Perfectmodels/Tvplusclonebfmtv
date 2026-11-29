import {redirect} from 'next/navigation';
import {createAuthClient} from '../../lib/auth/server';
import AuthShell from '../../components/auth/AuthShell';
import FirstLoginForm from '../../components/auth/FirstLoginForm';
export const dynamic='force-dynamic';
export const metadata={title:'Première connexion — TV+ Afrique',robots:{index:false,follow:false}};
export default async function Page(){
 const db=await createAuthClient(),{data:{user}}=await db.auth.getUser();
 if(!user||typeof user.app_metadata?.tvplus_pending_role!=='string')redirect('/connexion');
 return <AuthShell title="Première connexion" subtitle="Remplacez votre mot de passe provisoire pour activer votre compte."><FirstLoginForm/></AuthShell>;
}
