import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"private, no-store"}})}
function err(message:string,status:number){return reply({error:message},status)}
Deno.serve(async(req)=>{
 if(req.method!=="POST")return err("Méthode refusée.",405);
 const token=req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return err("Authentification requise.",401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!anon)return err("Configuration indisponible.",503);
 const db=createClient(url,anon,{...opts,global:{headers:{Authorization:"Bearer "+token}}});
 const {data:{user},error:authError}=await db.auth.getUser(token);
 if(authError||!user?.email_confirmed_at)return err("Authentification requise.",401);
 const [{data:allowed,error:permissionError},{data:actorRole,error:roleError}]=await Promise.all([db.rpc("has_permission",{permission:"users.manage"}),db.rpc("current_app_role")]);
 if(permissionError||roleError||!allowed||!actorRole)return err("Permission insuffisante.",403);
 let input;try{input=await req.json()}catch{return err("Requête invalide.",400)}
 const email=typeof input.email==="string"?input.email.trim().toLowerCase():"", fullName=typeof input.fullName==="string"?input.fullName.trim():"", role=input.role, password=input.password;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||fullName.length<2||fullName.length>120||typeof password!=="string"||password.length<10||password.length>200||!/\d/.test(password)||typeof role!=="string"||!/^[a-z_]{2,50}$/.test(role))return err("Vérifiez les champs du compte.",400);
 if(role==="super_admin"||(role==="admin"&&actorRole!=="super_admin"))return err("Attribution de ce rôle interdite.",403);
 const {data:validRole,error:validError}=await db.from("roles").select("key").eq("key",role).maybeSingle();
 if(validError||!validRole)return err("Rôle indisponible.",400);
 let secret="";try{secret=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default??""}catch{}
 const keys=[...new Set([secret,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??""].filter(Boolean))];
 let admin:ReturnType<typeof createClient>|undefined;
 for(const key of keys){const client=createClient(url,key,opts);const probe=await client.auth.admin.listUsers({page:1,perPage:1});if(!probe.error){admin=client;break}}
 if(!admin)return err("Accès administratif Supabase indisponible.",503);
 const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:fullName},app_metadata:{tvplus_managed_account:true,tvplus_activation_id:crypto.randomUUID()}});
 if(error||!data.user)return err(error?.code==="email_exists"||error?.code==="user_already_exists"?"Cette adresse est déjà utilisée.":"Création du compte impossible.",error?.code==="email_exists"||error?.code==="user_already_exists"?409:503);
 const id=data.user.id;
 const {data:profile,error:profileError}=await admin.from("profiles").update({role,is_active:true}).eq("id",id).eq("role","reader").select("id,full_name,role,is_active").maybeSingle();
 if(profileError||!profile){await admin.auth.admin.deleteUser(id);return err("Initialisation du profil impossible.",503)}
 await admin.from("audit_logs").insert({actor_id:user.id,action:"account_created",entity:"profiles",entity_id:id,details:{role}});
 return reply({id,email,full_name:fullName,role,is_active:true},201);
});