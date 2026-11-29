-- Keep previous accounts unchanged. Newly provisioned accounts must present a token issued after first-login activation.
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS public.app_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 SELECT p.role FROM public.profiles p JOIN auth.users u ON u.id=p.id
 WHERE p.id=(SELECT auth.uid()) AND p.is_active AND p.role<>'reader'::public.app_role
 AND (
  coalesce(u.raw_app_meta_data->>'tvplus_managed_account','false') <> 'true'
  OR (
    u.raw_app_meta_data->>'tvplus_pending_role' IS NULL
    AND u.raw_app_meta_data->>'tvplus_activation_id' IS NOT NULL
    AND (SELECT auth.jwt())->'app_metadata'->>'tvplus_activation_id'=u.raw_app_meta_data->>'tvplus_activation_id'
  )
 )
$function$;
CREATE OR REPLACE FUNCTION public.has_permission(permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 SELECT EXISTS(SELECT 1 FROM public.roles r
 WHERE r.key=(SELECT public.current_app_role()) AND permission=ANY(r.permissions))
$function$;
