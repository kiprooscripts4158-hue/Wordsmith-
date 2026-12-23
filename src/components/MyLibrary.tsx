import { useCallback, useEffect, useState } from 'react';
import { Bookmark, BookOpen, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ContinueReading from './ContinueReading';

type Work = { work_id:string; title:string; author:string; category:string; summary:string; body:string; cover:string; published_at:string };

export default function MyLibrary({userId,notify,onOpenWork}:{userId:string;notify:(message:string)=>void;onOpenWork:(work:Work)=>void}){
 const [saved,setSaved]=useState<Work[]>([]);
 const [loading,setLoading]=useState(true);

 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  try{
   const {data:marks,error}=await supabase.from('marks').select('work_id').eq('user_id',userId).eq('kind','save').order('created_at',{ascending:false});
   if(error)throw error;
   const ids=[...new Set((marks??[]).map(row=>row.work_id as string))];
   if(!ids.length){setSaved([]);return;}
   const {data:works,error:worksError}=await supabase.from('published_works').select('work_id,title,author,category,summary,body,cover,published_at').in('work_id',ids);
   if(worksError)throw worksError;
   const byId=new Map(((works??[]) as Work[]).map(work=>[work.work_id,work]));
   setSaved(ids.map(id=>byId.get(id)).filter(Boolean) as Work[]);
  }catch(error){notify(error instanceof Error?'Your saved library could not load: '+error.message:'Your saved library could not load.');}
  finally{setLoading(false);}
 },[userId,notify]);

 useEffect(()=>{void load();},[load]);

 async function remove(work:Work){
  if(!supabase)return;
  const {error}=await supabase.from('marks').delete().eq('user_id',userId).eq('work_id',work.work_id).eq('kind','save');
  if(error)notify('This bookmark could not be removed: '+error.message);
  else setSaved(current=>current.filter(item=>item.work_id!==work.work_id));
 }

 return <div className="my-library-portal">
  <ContinueReading userId={userId} notify={notify} onOpenWork={onOpenWork}/>
  <section className="saved-library">
   <div className="saved-library-heading"><div><span className="eyebrow">KEPT CLOSE</span><h3>Saved works</h3><p>Books and pieces you have bookmarked for later.</p></div><span className="saved-library-count">{saved.length} saved</span></div>
   {loading?<p className="muted">Gathering your saved works…</p>:saved.length?<div className="saved-library-list">{saved.map(work=><article className="saved-library-item" key={work.work_id}>
    <button className="saved-library-cover" onClick={()=>onOpenWork(work)} aria-label={'Read '+work.title}>{work.cover?<img src={work.cover} alt=""/>:<span><BookOpen size={24}/></span>}</button>
    <div className="saved-library-copy"><small>{work.category}</small><h4>{work.title}</h4><p>by {work.author}</p>{work.summary&&<span>{work.summary}</span>}<button className="saved-library-open" onClick={()=>onOpenWork(work)}>Open work <b>→</b></button></div>
    <button className="saved-library-remove" onClick={()=>remove(work)} aria-label={'Remove '+work.title+' from saved works'} title="Remove bookmark"><Trash2 size={15}/></button>
   </article>)}</div>:<div className="empty saved-library-empty"><Bookmark size={25}/><h3>Your saved shelf is waiting.</h3><p>Bookmark a poem, story or play while reading and it will appear here.</p></div>}
  </section>
 </div>;
}
