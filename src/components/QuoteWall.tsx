import { useCallback, useEffect, useState } from 'react';
import { Quote, ArrowUpRight } from 'lucide-react';
import { supabase } from '../lib/supabase';

type SharedQuote={id:string;quote:string;work_id:string;user_id:string;created_at:string};
type Work={work_id:string;title:string;author:string;category:string;summary:string;body:string;cover:string;published_at:string};
type QuoteCard=SharedQuote&{readerName:string;work:Work|null};

export default function QuoteWall({notify,onOpenWork,refreshKey=0}:{notify:(message:string)=>void;onOpenWork:(work:Work)=>void;refreshKey?:number}){
 const [quotes,setQuotes]=useState<QuoteCard[]>([]);
 const [loading,setLoading]=useState(true);

 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  try{
   const {data,error}=await supabase.from('reading_annotations').select('id,quote,work_id,user_id,created_at,shared').eq('shared',true).order('created_at',{ascending:false}).limit(36);
   if(error)throw error;
   const rows=(data??[]) as SharedQuote[];
   if(!rows.length){setQuotes([]);return;}
   const workIds=[...new Set(rows.map(row=>row.work_id))];
   const userIds=[...new Set(rows.map(row=>row.user_id))];
   const [workRes,profileRes]=await Promise.all([
    supabase.from('published_works').select('work_id,title,author,category,summary,body,cover,published_at').in('work_id',workIds),
    supabase.from('profiles').select('user_id,name,show_name').in('user_id',userIds)
   ]);
   if(workRes.error)throw workRes.error;
   if(profileRes.error)throw profileRes.error;
   const workMap=new Map<string,Work>(((workRes.data??[]) as Work[]).map(work=>[work.work_id,work] as [string,Work]));
   const profileMap=new Map<string,{name:string;show_name:boolean}>(((profileRes.data??[]) as {user_id:string;name:string;show_name:boolean}[]).map(profile=>[profile.user_id,{name:profile.name,show_name:profile.show_name}] as [string,{name:string;show_name:boolean}]));
   setQuotes(rows.map(row=>({ ...row,readerName:profileMap.get(row.user_id)?.show_name===false?'Reader':profileMap.get(row.user_id)?.name||'Reader',work:workMap.get(row.work_id)||null })).filter(row=>row.work));
  }catch(error){notify(error instanceof Error?error.message:'The Quote Wall could not load.');}
  finally{setLoading(false);}
 },[notify,refreshKey]);

 useEffect(()=>{void load();},[load]);

 if(loading)return <section id="quote-wall" className="quote-wall section"><div className="quote-wall-heading"><span className="eyebrow">LINES THAT STAY WITH YOU</span><h2>The Quote <em>Wall.</em></h2></div><p className="muted">Loading shared passages…</p></section>;
 if(!quotes.length)return <section id="quote-wall" className="quote-wall section"><div className="quote-wall-heading"><div><span className="eyebrow">LINES THAT STAY WITH YOU</span><h2>The Quote <em>Wall.</em></h2><p>A few lines readers wanted to share from work in the Wordsmith library.</p></div></div><div className="quote-wall-empty">Nothing has been shared here yet. While reading, save a passage to your notes and choose “Share to Quote Wall” when you want others to see it.</div></section>;
 return <section id="quote-wall" className="quote-wall section"><div className="quote-wall-heading"><div><span className="eyebrow">LINES THAT STAY WITH YOU</span><h2>The Quote <em>Wall.</em></h2><p>A few lines readers wanted to share from work in the Wordsmith library.</p></div><span className="quote-wall-count">{quotes.length} RECENT SHARED PASSAGES</span></div><div className="quote-wall-grid">{quotes.map(item=><article className="quote-wall-card" key={item.id}><Quote size={19}/><blockquote>{item.quote}</blockquote><div className="quote-wall-credit"><span>{item.readerName}</span><small>From <b>{item.work?.title}</b> · {item.work?.author}</small></div>{item.work&&<button onClick={()=>onOpenWork(item.work!)}>Read the work <ArrowUpRight size={14}/></button>}</article>)}</div></section>;
}
