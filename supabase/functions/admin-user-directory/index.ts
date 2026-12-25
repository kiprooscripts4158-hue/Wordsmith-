import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:corsHeaders});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json(405,{error:"Method not allowed."});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const auth=req.headers.get("Authorization")??"",token=auth.replace(/^Bearer\s+/i,"");
 if(!url||!anon||!service){console.error("Missing admin directory environment variables.");return json(500,{error:"The member directory is not configured."});}
 if(!token||token===auth)return json(401,{error:"Sign in is required."});
 try{
  const caller=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authData,error:authError}=await caller.auth.getUser(token);
  if(authError||!authData.user)return json(401,{error:"Your sign-in session could not be verified."});
  const {data:isOwner,error:ownerError}=await caller.rpc("am_i_owner");
  if(ownerError||isOwner!==true)return json(403,{error:"This directory is restricted to WORDSMITH owners."});
  const body=await req.json().catch(()=>({}));
  const page=Math.max(1,Math.min(200,Number.isInteger(body?.page)?body.page:1));
  const perPage=Math.max(10,Math.min(100,Number.isInteger(body?.perPage)?body.perPage:50));
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authResult,error:listError}=await admin.auth.admin.listUsers({page,perPage});
  if(listError){console.error("Auth admin listUsers failed:",listError.message);return json(502,{error:"Registered accounts could not be retrieved."});}
  const users=authResult.users??[],ids=users.map(user=>user.id);
  if(!ids.length)return json(200,{users:[],page,perPage,hasMore:false});
  const [profiles,works,published,ideas]=await Promise.all([
   admin.from("profiles").select("user_id,name").in("user_id",ids),
   admin.from("works").select("writer_id").in("writer_id",ids),
   admin.from("published_works").select("writer_id").in("writer_id",ids),
   admin.from("ideas").select("user_id").in("user_id",ids)
  ]);
  for(const result of [profiles,works,published,ideas])if(result.error){console.error("Directory enrichment failed:",result.error.message);return json(502,{error:"Member account details could not be loaded."});}
  const names=new Map<string,string>((profiles.data??[]).map((p:{user_id:string;name:string})=>[p.user_id,p.name]));
  const countBy=(rows:Array<{writer_id?:string;user_id?:string}>,field:"writer_id"|"user_id")=>{const out=new Map<string,number>();for(const row of rows){const id=row[field];if(id)out.set(id,(out.get(id)??0)+1);}return out;};
  const manuscriptCounts=countBy(works.data??[],"writer_id"),publishedCounts=countBy(published.data??[],"writer_id"),ideaCounts=countBy(ideas.data??[],"user_id");
  const directoryUsers=users.map(user=>{
   const meta=user.user_metadata??{},profileName=names.get(user.id);
   const display=[profileName,meta.display_name,meta.full_name,meta.name].find(v=>typeof v==="string"&&v.trim().length>0);
   return {id:user.id,display_name:(display??user.email??"Unnamed member").trim(),email:user.email??"",account_type:meta.account_type==="reader"?"reader":"writer",created_at:user.created_at,last_sign_in_at:user.last_sign_in_at??null,email_confirmed_at:user.email_confirmed_at??user.confirmed_at??null,manuscripts_count:manuscriptCounts.get(user.id)??0,published_count:publishedCounts.get(user.id)??0,ideas_count:ideaCounts.get(user.id)??0};
  });
  return json(200,{users:directoryUsers,page,perPage,hasMore:users.length===perPage});
 }catch(error){console.error("Admin directory request failed:",error);return json(500,{error:"The member directory could not be loaded."});}
});
