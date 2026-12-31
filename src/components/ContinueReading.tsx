import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Clock3, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Work = { work_id:string; title:string; author:string; category:string; summary:string; body:string; cover:string; published_at:string };
type Progress = { work_id:string; progress_percent:number|string; updated_at:string };
type ReadingItem = Work & { progress:number; lastRead:string };

export default function ContinueReading({userId,notify,onOpenWork}:{userId:string;notify:(message:string)=>void;onOpenWork:(work:Work)=>void}){
 const [items,setItems]=useState<ReadingItem[]>([]);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState('');

 const load=useCallback(async()=>{
  if(!supabase){setLoadError('Reading history is temporarily unavailable.');setLoading(false);return;}
  setLoading(true);
  setLoadError('');
  try{
   const {data,error}=await supabase.from('reading_progress').select('work_id,progress_percent,updated_at').eq('user_id',userId).order('updated_at',{ascending:false}).limit(8);
   if(error)throw error;
   const progress=(data??[]) as Progress[];
   if(!progress.length){setItems([]);return;}
   const ids=progress.map(item=>item.work_id);
   const {data:works,error:worksError}=await supabase.from('published_works').select('work_id,title,author,category,summary,body,cover,published_at').in('work_id',ids);
   if(worksError)throw worksError;
   const byId=new Map<string,Work>(((works??[]) as Work[]).map(work=>[work.work_id,work] as [string,Work]));
   setItems(progress.map(item=>{const work=byId.get(item.work_id);return work?{...work,progress:Math.max(0,Math.min(100,Number(item.progress_percent)||0)),lastRead:item.updated_at}:null;}).filter(Boolean) as ReadingItem[]);
  }catch(error){const message=error instanceof Error?error.message:'Your reading history could not load.';setLoadError(message);notify(message);}
  finally{setLoading(false);}
 },[userId,notify]);

 useEffect(()=>{void load();const refresh=()=>void load();window.addEventListener('wordsmith-reading-progress-updated',refresh);return()=>window.removeEventListener('wordsmith-reading-progress-updated',refresh);},[load]);

 async function remove(item:ReadingItem){
  if(!supabase)return;
  try{
   const {error}=await supabase.from('reading_progress').delete().eq('user_id',userId).eq('work_id',item.work_id);
   if(error)notify('Reading history item could not be removed: '+error.message);
   else setItems(old=>old.filter(x=>x.work_id!==item.work_id));
  }catch(error){notify(error instanceof Error?error.message:'Reading history item could not be removed.');}
 }

 if(loading)return <section className="continue-reading" aria-busy="true"><div className="continue-reading-heading"><span className="eyebrow">YOUR READING DESK</span><h3>Continue reading</h3></div><p className="muted" role="status">Loading your recent reading…</p></section>;
 if(loadError)return <section className="continue-reading continue-reading-error" aria-labelledby="continue-reading-title"><div className="continue-reading-heading"><div><span className="eyebrow">YOUR READING DESK</span><h3 id="continue-reading-title">Continue reading</h3></div><button type="button" className="quiet" onClick={()=>void load()}><Clock3 size={14}/> Retry</button></div><p role="alert">Your recent reading could not be displayed. Your saved progress has not been deleted.</p></section>;
 if(!items.length)return null;
 return <section className="continue-reading"><div className="continue-reading-heading"><div><span className="eyebrow">YOUR READING DESK</span><h3>Continue reading.</h3><p>Pick up where you left the page.</p></div><span><Clock3 size={14}/> RECENTLY OPENED</span></div><div className="continue-reading-grid">{items.map(item=><article key={item.work_id} className="continue-reading-card"><button type="button" className="continue-reading-cover" onClick={()=>onOpenWork(item)} aria-label={"Continue reading "+item.title}>{item.cover?<img src={item.cover} alt=""/>:<span><BookOpen size={24}/></span>}</button><div className="continue-reading-info"><small>{item.category}</small><h4>{item.title}</h4><p>{item.author}</p><div className="continue-reading-progress" role="progressbar" aria-label={"Reading progress for "+item.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress)}><span style={{width:item.progress+'%'}}/></div><div className="continue-reading-meta"><small>{Math.round(item.progress)}% read</small><button type="button" onClick={()=>remove(item)} title="Remove from reading history" aria-label={'Remove '+item.title+' from reading history'}><Trash2 size={13}/></button></div><button type="button" className="continue-reading-open" onClick={()=>onOpenWork(item)}>{item.progress>=99?'Read again':'Continue reading'} <span>→</span></button></div></article>)}</div></section>;
}
