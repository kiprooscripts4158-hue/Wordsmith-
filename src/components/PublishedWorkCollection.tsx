import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, BookOpen, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import WordsmithConfirmDialog from './WordsmithConfirmDialog';

type PublishedWork = { work_id:string; title:string; category:string; author:string; summary:string; cover:string; published_at:string };
type LinkRow = { id:string; work_id:string; sort_order:number; created_at:string };

export default function PublishedWorkCollection({projectId,userId,notify}:{projectId:string;userId:string;notify:(message:string)=>void}){
 const [available,setAvailable]=useState<PublishedWork[]>([]);
 const [linked,setLinked]=useState<PublishedWork[]>([]);
 const [links,setLinks]=useState<LinkRow[]>([]);
 const [selectedWork,setSelectedWork]=useState('');
 const [busy,setBusy]=useState(false);
 const [confirmation,setConfirmation]=useState<{title:string;message:string;confirmLabel:string;onConfirm:()=>Promise<void>}|null>(null),[confirmationBusy,setConfirmationBusy]=useState(false);
 const load=useCallback(async()=>{
  if(!supabase)return;
  const [worksResult,linksResult]=await Promise.all([
   supabase.from('published_works').select('work_id,title,category,author,summary,cover,published_at').eq('writer_id',userId).order('published_at',{ascending:false}),
   supabase.from('studio_project_published_works').select('id,work_id,sort_order,created_at').eq('project_id',projectId).order('sort_order',{ascending:true}).order('created_at',{ascending:true})
  ]);
  if(worksResult.error){notify('Your published works could not be loaded: '+worksResult.error.message);return;}
  if(linksResult.error){notify('Collection links could not be loaded: '+linksResult.error.message);return;}
  const works=(worksResult.data??[]) as PublishedWork[];
  const loadedLinks=(linksResult.data??[]) as LinkRow[];
  const byId=new Map(works.map(work=>[work.work_id,work]));
  setLinks(loadedLinks);
  setLinked(loadedLinks.map(link=>byId.get(link.work_id)).filter((work):work is PublishedWork=>Boolean(work)));
  setAvailable(works.filter(work=>!loadedLinks.some(link=>link.work_id===work.work_id)));
 },[projectId,userId,notify]);
 useEffect(()=>{void load();},[load]);
 async function addWork(){
  if(!supabase||!selectedWork)return;
  setBusy(true);
  const nextOrder=links.reduce((max,link)=>Math.max(max,link.sort_order),-1)+1;
  const {error}=await supabase.from('studio_project_published_works').insert({project_id:projectId,work_id:selectedWork,added_by:userId,sort_order:nextOrder});
  if(error)notify(error.code==='23505'?'That work is already in this collection.': 'Could not add the published work: '+error.message);
  else{notify('Published work added to the collection. The original published edition remains unchanged.');setSelectedWork('');await load();}
  setBusy(false);
 }
 function removeWork(workId:string){
  if(!supabase)return;const db=supabase;
  const work=linked.find(item=>item.work_id===workId);
  setConfirmation({title:'Remove this work from the collection?',message:'“'+(work?.title||'This published work')+'” will be unlinked from this collection. The original published work and its reading history will remain unchanged.',confirmLabel:'Remove from collection',onConfirm:async()=>{
   setBusy(true);
   try{
    const link=links.find(item=>item.work_id===workId);
    if(!link){notify('This work is no longer linked to the collection. Refresh and try again.');return;}
    const {error}=await db.from('studio_project_published_works').delete().eq('id',link.id);
    if(error)notify('Could not remove the collection link: '+error.message);
    else{notify('Removed from this collection. The published work is untouched.');await load();}
   }finally{setBusy(false);}
  }});
 }
 async function runConfirmation(){if(!confirmation||confirmationBusy)return;const pending=confirmation;setConfirmationBusy(true);try{await pending.onConfirm();}catch(error){notify(error instanceof Error?error.message:'That action could not be completed.');}finally{setConfirmationBusy(false);setConfirmation(null);}}
 return <section className="creative-panel published-work-collection" aria-label="Published works in this collection">
  <div className="creative-panel-top"><div><span className="eyebrow">BUILD YOUR COLLECTION</span><h3><BookOpen size={16}/> Add published work</h3></div><button className="quiet" type="button" onClick={()=>void load()} disabled={busy} aria-label="Refresh published works"><RefreshCw size={14}/></button></div>
  <p className="muted">Add a piece you have already published to this collection. Wordsmith links to the original, so its published text and reading history stay as they are.</p>
  {available.length?<div className="published-work-add-row"><select value={selectedWork} onChange={event=>setSelectedWork(event.target.value)} aria-label="Choose a published work"><option value="">Choose a published work…</option>{available.map(work=><option key={work.work_id} value={work.work_id}>{work.title} · {work.category}</option>)}</select><button className="primary" type="button" onClick={()=>void addWork()} disabled={busy||!selectedWork}><Plus size={15}/> Add to collection</button></div>:<p className="muted">{linked.length?'You have already added all your published works here.':'There are no published works on this account yet.'}</p>}
  <div className="published-work-linked-list">{linked.map((work,index)=><article key={work.work_id}><span className="published-work-order">{String(index+1).padStart(2,'0')}</span>{work.cover&&<img src={work.cover} alt="" loading="lazy"/>}<div><b>{work.title}</b><small>{work.category} · {work.author}</small>{work.summary&&<p>{work.summary}</p>}</div><button className="quiet" type="button" onClick={()=>void removeWork(work.work_id)} disabled={busy} aria-label={'Remove '+work.title+' from collection'} title="Remove from collection"><Trash2 size={14}/></button></article>)}</div>
  {confirmation&&<WordsmithConfirmDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.confirmLabel} destructive busy={confirmationBusy} onCancel={()=>setConfirmation(null)} onConfirm={()=>void runConfirmation()}/>}
 </section>;
}
