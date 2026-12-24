import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {getAuthenticatedUser} from "@/lib/supabase/auth";
export const dynamic="force-dynamic";
export async function GET(){
 const headers={"Cache-Control":"private, no-store"};
 try{
  const user=await getAuthenticatedUser(await createClient());
  if(!user)return Response.json({error:"authentication_required"},{status:401,headers});
  const admin=await createAdminClient();
  const {data,error}=await admin.rpc("intelligent_personal_usage_snapshot",{p_owner_id:user.id});
  if(error||!data)return Response.json({error:"usage_unavailable"},{status:503,headers});
  return Response.json(data,{headers});
 }catch{return Response.json({error:"usage_unavailable"},{status:503,headers});}
}
