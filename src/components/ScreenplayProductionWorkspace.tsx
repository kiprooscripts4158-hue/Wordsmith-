import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Activity, Camera, Clapperboard, ClipboardList, Coins, Film, MapPin, Plus, Save, Trash2, Users, X, BookOpen, Search, CalendarDays, Layers3 } from 'lucide-react';

type Project = { id:string; title:string; description:string; owner_id:string };
type Part = { id:string; sequence:number; title:string; body:string };
type AssetType = 'beat'|'character'|'location'|'breakdown'|'shot'|'storyboard'|'schedule'|'budget'|'crew'|'research';
type RecordItem = { id:string; project_id:string; created_by:string; asset_type:AssetType; title:string; details:string; sort_order:number; created_at:string; updated_at:string };
const sections:{id:string;label:string;singular:string;type:AssetType;hint:string;icon:any}[]=[
 {id:'overview',label:'Overview',singular:'overview',type:'research',hint:'Production snapshot',icon:Activity},
 {id:'story',label:'Story',singular:'story beat',type:'beat',hint:'Acts, beats and story structure',icon:BookOpen},
 {id:'characters',label:'Characters',singular:'character',type:'character',hint:'Cast of characters and arcs',icon:Users},
 {id:'locations',label:'Locations',singular:'location',type:'location',hint:'Sets, places and location notes',icon:MapPin},
 {id:'breakdown',label:'Breakdown',singular:'breakdown item',type:'breakdown',hint:'Props, wardrobe, vehicles, VFX and scene needs',icon:ClipboardList},
 {id:'shots',label:'Shot list',singular:'shot',type:'shot',hint:'Camera coverage and shot planning',icon:Camera},
 {id:'storyboard',label:'Storyboard',singular:'storyboard panel',type:'storyboard',hint:'Visual panels and sequence notes',icon:Layers3},
 {id:'schedule',label:'Schedule',singular:'shoot-day entry',type:'schedule',hint:'Shoot days and scene scheduling',icon:CalendarDays},
 {id:'budget',label:'Budget',singular:'budget line',type:'budget',hint:'Estimated and actual production costs',icon:Coins},
 {id:'crew',label:'Cast & crew',singular:'crew record',type:'crew',hint:'People and production departments',icon:Users},
 {id:'research',label:'Research',singular:'research note',type:'research',hint:'Sources, references and continuity',icon:Search}
];
const prompts:Record<AssetType,string>={
 beat:'Act, sequence, story beat, page range and what changes in this moment.',
 character:'Age range, role, objective, conflict, personality, backstory, arc and casting notes.',
 location:'INT/EXT, practical location or set, atmosphere, access, permits, continuity and notes.',
 breakdown:'Scene number, category (props / wardrobe / makeup / vehicles / VFX / sound / extras), item, quantity and department notes.',
 shot:'Scene number, shot number, shot size, angle, movement, lens, subject, action, sound and equipment.',
 storyboard:'Scene and panel number, frame description, composition, camera movement, reference image URL or visual notes.',
 schedule:'Shoot day, date, scene numbers, location, cast required, estimated duration and special constraints.',
 budget:'Department, line item, estimated cost, actual cost, quantity, vendor and payment status. Use KES or your chosen currency.',
 crew:'Person, production role, department, contact details and availability. Keep private contact details limited to project members.',
 research:'Question, source title, author/organisation, URL, finding, verification status and how it affects the story.'
};
export default function ScreenplayProductionWorkspace({project,parts,userId,notify}:{project:Project;parts:Part[];userId:string;notify:(message:string)=>void}){
 const [active,setActive]=useState('overview');
 const [records,setRecords]=useState<RecordItem[]>([]);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState('');
 const [deleteConfirmation,setDeleteConfirmation]=useState<RecordItem|null>(null);
 const [deleteBusy,setDeleteBusy]=useState(false);
 const [busy,setBusy]=useState(false);
 const [title,setTitle]=useState('');
 const [details,setDetails]=useState('');
 const [editing,setEditing]=useState<RecordItem|null>(null);
 const [query,setQuery]=useState('');
 const section=sections.find(x=>x.id===active)||sections[0];
 const load=useCallback(async()=>{
  if(!supabase){setLoadError('The production workspace is unavailable because the database connection is not configured.');setLoading(false);return;}
  setLoading(true);setLoadError('');
  try{
   const {data,error}=await supabase.from('studio_project_assets').select('*').eq('project_id',project.id).order('sort_order').order('created_at',{ascending:false});
   if(error)throw error;
   setRecords((data??[]) as RecordItem[]);
  }catch(error){const message=error instanceof Error?error.message:'Production records could not load.';setLoadError(message);notify('Production workspace could not load: '+message);}
  finally{setLoading(false);}
 },[project.id,notify]);
 useEffect(()=>{setRecords([]);setActive('overview');setEditing(null);setTitle('');setDetails('');void load();},[project.id,load]);
 const rows=useMemo(()=>records.filter(r=>r.asset_type===section.type&&(!query.trim()||(r.title+' '+r.details).toLowerCase().includes(query.toLowerCase()))),[records,section.type,query]);
 const counts=useMemo(()=>Object.fromEntries(sections.map(s=>[s.id,records.filter(r=>r.asset_type===s.type).length])),[records]);
 const save=async()=>{
  if(!supabase||!title.trim())return notify('Add a title before saving.');
  setBusy(true);
  try{
   const payload={project_id:project.id,created_by:userId,asset_type:section.type,title:title.trim(),details:details.trim(),updated_at:new Date().toISOString()};
   const result=editing
    ?await supabase.from('studio_project_assets').update({title:payload.title,details:payload.details,updated_at:payload.updated_at}).eq('id',editing.id).select('*').single()
    :await supabase.from('studio_project_assets').insert(payload).select('*').single();
   if(result.error)throw result.error;
   setRecords(old=>editing?old.map(x=>x.id===editing.id?result.data as RecordItem:x):[result.data as RecordItem,...old]);
   setTitle('');setDetails('');setEditing(null);notify('Saved to the screenplay production workspace.');
  }catch(error){notify('Could not save this production item: '+(error instanceof Error?error.message:'Please try again.'));}
  finally{setBusy(false);}
 };
 const edit=(item:RecordItem)=>{setEditing(item);setTitle(item.title);setDetails(item.details);};
 const remove=(item:RecordItem)=>setDeleteConfirmation(item);
 const confirmRemove=async()=>{
  if(!supabase||!deleteConfirmation||deleteBusy)return;
  setDeleteBusy(true);
  try{
   const {error}=await supabase.from('studio_project_assets').delete().eq('id',deleteConfirmation.id);
   if(error)throw error;
   setRecords(old=>old.filter(x=>x.id!==deleteConfirmation.id));
   setDeleteConfirmation(null);
   notify('Production item deleted.');
  }catch(error){notify('Could not delete item: '+(error instanceof Error?error.message:'Please try again.'));}
  finally{setDeleteBusy(false);}
 };
 const sceneCount=parts.length;
 return <section className="screenplay-production" aria-label="Screenplay production workspace">
  <header className="screenplay-production-header"><div><span className="eyebrow">FILMMAKING WORKSPACE</span><h3>{project.title} <span>Production</span></h3><p>One connected space for story development, screenplay planning and production preparation.</p></div><div className="screenplay-production-stats"><div><b>{sceneCount}</b><small>Script scenes</small></div><div><b>{records.filter(x=>x.asset_type==='character').length}</b><small>Characters</small></div><div><b>{records.filter(x=>x.asset_type==='shot').length}</b><small>Shots planned</small></div></div></header>
  <nav className="screenplay-production-nav" aria-label="Production tools">{sections.map(s=>{const Icon=s.icon;return <button type="button" key={s.id} className={active===s.id?'active':''} onClick={()=>{setActive(s.id);setEditing(null);setTitle('');setDetails('');setQuery('');}}><Icon size={15}/><span>{s.label}</span>{s.id!=='overview'&&<small>{counts[s.id]||0}</small>}</button>;})}</nav>
  {loadError&&<div className="screenplay-production-error" role="alert"><p>Production records could not be loaded. Your saved project data has not been deleted.</p><button type="button" onClick={()=>void load()} disabled={loading}>Retry</button></div>}
  {active==='overview'?<div className="screenplay-production-overview">
   <div className="screenplay-production-welcome"><div><span className="eyebrow">PROJECT CONTROL ROOM</span><h4>From first idea to final frame.</h4><p>Build the story, prepare the scenes, plan the shoot and keep every production decision attached to this project.</p></div><button type="button" onClick={()=>setActive('story')}><Plus size={15}/> Develop the story</button></div>
   <div className="screenplay-production-grid">{sections.slice(1).map(s=>{const Icon=s.icon;return <button type="button" key={s.id} onClick={()=>setActive(s.id)}><span className="screenplay-production-icon"><Icon size={18}/></span><span><b>{s.label}</b><small>{s.hint}</small></span><strong>{counts[s.id]||0}</strong></button>;})}</div>
   <div className="screenplay-production-lower"><article><span className="eyebrow">SCRIPT CONTENT</span><h4>Scene binder</h4>{parts.length?parts.map(p=><button key={p.id} onClick={()=>setActive('breakdown')}><span>{String(p.sequence).padStart(2,'0')}</span><b>{p.title||'Untitled scene'}</b><small>{p.body.trim().split(/\s+/).filter(Boolean).length} words</small></button>):<p>Your saved screenplay scenes will appear here. Start by adding the first scene in the script editor.</p>}</article><article><span className="eyebrow">PRODUCTION SNAPSHOT</span><h4>Planning progress</h4><div className="screenplay-production-progress"><span style={{width:Math.min(100,Math.round([records.some(x=>x.asset_type==='beat'),records.some(x=>x.asset_type==='character'),records.some(x=>x.asset_type==='location'),records.some(x=>x.asset_type==='breakdown'),records.some(x=>x.asset_type==='shot'),records.some(x=>x.asset_type==='schedule')].filter(Boolean).length/6*100))+'%'}}/></div><p>{[records.some(x=>x.asset_type==='beat'),records.some(x=>x.asset_type==='character'),records.some(x=>x.asset_type==='location'),records.some(x=>x.asset_type==='breakdown'),records.some(x=>x.asset_type==='shot'),records.some(x=>x.asset_type==='schedule')].filter(Boolean).length} of 6 core planning areas started.</p><small>Planning progress is based on saved records, not an arbitrary quality score.</small></article></div>
  </div>:<div className="screenplay-production-workarea">
   <div className="screenplay-production-sectionhead"><div><span className="eyebrow">PRODUCTION TOOL</span><h4>{section.label}</h4><p>{section.hint}. These records are saved to this project and shared only with its authorised members.</p></div><div className="screenplay-production-actions"><input aria-label={'Search '+section.label} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search saved items"/><button type="button" onClick={()=>{setEditing(null);setTitle('');setDetails('');}}><Plus size={15}/> Add item</button></div></div>
   <div className="screenplay-production-columns"><div className="screenplay-production-list">{loading?<p role="status">Loading project records…</p>:loadError?<p role="alert">The saved records are unavailable. Use Retry above to load them again.</p>:rows.length?rows.map(item=><article key={item.id} className={editing?.id===item.id?'selected':''}><button className="screenplay-production-record" type="button" onClick={()=>edit(item)}><b>{item.title}</b><small>{new Date(item.updated_at||item.created_at).toLocaleDateString()}</small><p>{item.details.length>180?item.details.slice(0,180)+'…':item.details||'No details yet.'}</p></button><button className="screenplay-production-delete" type="button" title="Delete item" onClick={()=>void remove(item)}><Trash2 size={14}/></button></article>):<div className="screenplay-production-empty"><Film size={26}/><b>No {section.label.toLowerCase()} yet</b><p>{section.hint}. Add your first item to start building this part of the production.</p></div>}</div>
    <form className="screenplay-production-form" onSubmit={e=>{e.preventDefault();void save();}}><div className="screenplay-production-formhead"><div><b>{editing?'Edit item':'New '+section.singular}</b><small>Saved in this project</small></div>{editing&&<button type="button" onClick={()=>{setEditing(null);setTitle('');setDetails('');}} aria-label="Close editor"><X size={16}/></button>}</div><label>Title<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={160} placeholder={section.id==='shots'?'e.g. CU - Silvester at the door':section.id==='storyboard'?'e.g. Opening sequence, panel 1':'Give this item a clear title'} required/></label><label>Details<textarea value={details} onChange={e=>setDetails(e.target.value)} rows={9} maxLength={12000} placeholder={prompts[section.type]}/></label><small className="screenplay-production-tip">{prompts[section.type]}</small><button className="primary" type="submit" disabled={busy||!title.trim()}><Save size={15}/>{busy?'Saving…':editing?'Save changes':'Save item'}</button></form>
   </div>
  </div>}
  <footer className="screenplay-production-footer"><span><Clapperboard size={14}/> WORDSMITH FILM STUDIO</span><small>Project data is stored in your private WORDSMITH workspace. Export and advanced production automation can be added as the workflow grows.</small></footer>
  {deleteConfirmation&&<div className="wordsmith-confirm-backdrop" role="presentation"><section className="wordsmith-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="production-delete-title" aria-describedby="production-delete-description"><div className="wordsmith-confirm-brand"><span className="wordsmith-confirm-mark">W</span><span>WORDSMITH<small>FILM STUDIO</small></span></div><span className="wordsmith-confirm-kicker">PLEASE CONFIRM</span><h2 id="production-delete-title">Delete this production item?</h2><p id="production-delete-description">“{deleteConfirmation.title}” will be permanently removed from this project.</p><div className="wordsmith-confirm-actions"><button type="button" className="wordsmith-confirm-cancel" disabled={deleteBusy} onClick={()=>setDeleteConfirmation(null)}>Keep this item</button><button type="button" className="wordsmith-confirm-delete" disabled={deleteBusy} onClick={()=>void confirmRemove()}>{deleteBusy?'Deleting…':'Delete permanently'}</button></div></section></div>}
 </section>;
}
