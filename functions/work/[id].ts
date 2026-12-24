interface Env { SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string }
interface PagesContext { request: Request; env: Env; params: { id?: string }; next: () => Promise<Response> }
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]??char));
export async function onRequest(context:PagesContext):Promise<Response>{
 const response=await context.next();
 const id=context.params.id??'';
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return response;
 try{
  const endpoint=new URL('/rest/v1/published_works',context.env.SUPABASE_URL);
  endpoint.searchParams.set('select','title,summary,author,cover,category');endpoint.searchParams.set('work_id','eq.'+id);endpoint.searchParams.set('limit','1');
  const result=await fetch(endpoint.toString(),{headers:{apikey:context.env.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+context.env.SUPABASE_PUBLISHABLE_KEY}});
  if(!result.ok)return response;
  const rows=await result.json() as Array<{title:string;summary:string;author:string;cover:string;category:string}>;
  const work=rows[0];if(!work)return response;
  const title=escapeHtml(work.title+' by '+work.author+' | WORDSMITH');
  const description=escapeHtml((work.summary||work.category+' by '+work.author+' on WORDSMITH').slice(0,240));
  const image=escapeHtml(work.cover||'https://kiproo.pages.dev/icon.svg');
  const html=await response.text();
  const metadata='<title>'+title+'</title><meta name="description" content="'+description+'"><meta property="og:type" content="article"><meta property="og:site_name" content="WORDSMITH"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:image" content="'+image+'"><meta property="og:url" content="https://kiproo.pages.dev/work/'+id+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+title+'"><meta name="twitter:description" content="'+description+'"><meta name="twitter:image" content="'+image+'">';
  const cleaned=html.replace(/<meta\s+(?:name|property)=["'](?:description|og:[^"']+|twitter:[^"']+)["'][^>]*>/gi,'');
  const output=cleaned.replace(/<title>[\s\S]*?<\/title>/i,metadata);
  const headers=new Headers(response.headers);headers.set('content-type','text/html; charset=utf-8');headers.set('cache-control','public, max-age=60, s-maxage=300');headers.delete('content-length');headers.delete('content-encoding');headers.delete('etag');
  return new Response(output,{status:response.status,statusText:response.statusText,headers});
 }catch{return response;}
}
