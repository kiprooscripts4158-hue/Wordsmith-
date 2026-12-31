import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Plus, Pencil, Trash2, Send, Eye, EyeOff, X, Feather, Quote } from 'lucide-react';
import { supabase } from '../lib/supabase';
import WordsmithConfirmDialog from './WordsmithConfirmDialog';

type Edition = { id:string; kind:'issue'|'letter'|'quote'; number:number|null; title:string; body:string; work_ids:string[]; published:boolean; created_at:string };
type MagazineWork = { work_id:string; title:string; category:string; author:string; summary:string; body:string; cover:string; published_at:string };

export default function Magazine({isOwner,notify,onOpenWork}:{isOwner:boolean;notify:(message:string)=>void;onOpenWork:(work:MagazineWork)=>void}){
 const [editions,setEditions]=useState<Edition[]>([]);
 const [works,setWorks]=useState<MagazineWork[]>([]);
 const [selected,setSelected]=useState<Edition|null>(null);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [confirmation,setConfirmation]=useState<{title:string;message:string;confirmLabel:string;onConfirm:()=>Promise<void>}|null>(null),[confirmationBusy,setConfirmationBusy]=useState(false);
 const [editorOpen,setEditorOpen]=useState(false);
 const [editingId,setEditingId]=useState<string|null>(null);
 const [formKind,setFormKind]=useState<'issue'|'letter'|'quote'>('issue');
 const [formNumber,setFormNumber]=useState('1');
 const [formTitle,setFormTitle]=useState('');
 const [formBody,setFormBody]=useState('');
 const [formWorkIds,setFormWorkIds]=useState<string[]>([]);

 const loadMagazine=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  try{
   const [editionRes,workRes]=await Promise.all([
    supabase.from('editions').select('id,kind,number,title,body,work_ids,published,created_at').order('created_at',{ascending:false}).limit(100),
    supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at').order('published_at',{ascending:false}).limit(300)
   ]);
   if(editionRes.error)notify('Magazine editions could not load: '+editionRes.error.message);
   else setEditions((editionRes.data??[]) as Edition[]);
   if(workRes.error)notify('Magazine contents could not load: '+workRes.error.message);
   else setWorks((workRes.data??[]) as MagazineWork[]);
  }catch(error){notify(error instanceof Error?error.message:'The magazine is unavailable right now.');}
  finally{setLoading(false);}
 },[notify]);

 useEffect(()=>{void loadMagazine();},[loadMagazine]);

 const issues=useMemo(()=>editions.filter(e=>e.published&&e.kind==='issue'),[editions]);
 const letters=useMemo(()=>editions.filter(e=>e.published&&e.kind==='letter'),[editions]);
 const quotes=useMemo(()=>editions.filter(e=>e.published&&e.kind==='quote'),[editions]);
 const selectedWorks=useMemo(()=>selected?selected.work_ids.map(id=>works.find(w=>w.work_id===id)).filter(Boolean) as MagazineWork[]:[],[selected,works]);
 const nextIssueNumber=useMemo(()=>Math.max(0,...editions.filter(e=>e.kind==='issue').map(e=>e.number||0))+1,[editions]);

 function startNew(kind:'issue'|'letter'|'quote'='issue'){
  setEditingId(null);setFormKind(kind);setFormNumber(String(nextIssueNumber));setFormTitle('');setFormBody('');setFormWorkIds([]);setEditorOpen(true);setSelected(null);
 }
 function editEdition(edition:Edition){
  setEditingId(edition.id);setFormKind(edition.kind);setFormNumber(String(edition.number||''));setFormTitle(edition.title);setFormBody(edition.body);setFormWorkIds(edition.work_ids||[]);setEditorOpen(true);setSelected(null);
 }
 function toggleWork(id:string){
  setFormWorkIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 }
 async function saveEdition(publish:boolean){
  if(!supabase)return;
  if(!formTitle.trim())return notify('Give this edition a title.');
  if(!formBody.trim())return notify('Add the editorial text or quotation before saving.');
  if(formTitle.trim().length>160||formBody.length>20000)return notify('The title or editorial text is too long.');
  const number=formNumber.trim()?Number(formNumber):null;
  if(formKind==='issue'&&(!number||!Number.isInteger(number)||number<1))return notify('An issue needs a positive whole number.');
  if(formKind==='issue'&&publish&&formWorkIds.length===0)return notify('Add at least one published work before releasing an issue.');
  setSaving(true);
  try{
   const payload={kind:formKind,number:formKind==='issue'?number:null,title:formTitle.trim(),body:formBody.trim(),work_ids:formKind==='issue'?formWorkIds:[],published:publish};
   const result=editingId
    ?await supabase.from('editions').update(payload).eq('id',editingId)
    :await supabase.from('editions').insert(payload);
   if(result.error)notify('Edition could not be saved: '+result.error.message);
   else{notify(publish?'Magazine edition published.':'Edition saved as a draft.');setEditorOpen(false);setEditingId(null);await loadMagazine();}
  }catch(error){notify(error instanceof Error?error.message:'Edition could not be saved.');}
  finally{setSaving(false);}
 }
 async function setPublication(edition:Edition,published:boolean){
  if(!supabase)return;
  if(published&&edition.kind==='issue'&&!edition.work_ids.length)return notify('Add published works before releasing this issue.');
  try{
   const {error}=await supabase.from('editions').update({published}).eq('id',edition.id);
   if(error)notify('Publication status could not be changed: '+error.message);
   else{notify(published?'Edition is now public.':'Edition returned to drafts.');await loadMagazine();}
  }catch(error){notify(error instanceof Error?error.message:'Publication status could not be changed.');}
 }
 function deleteEdition(edition:Edition){
  if(!supabase)return;const db=supabase;
  setConfirmation({title:'Delete this magazine item?',message:'“'+edition.title+'” will be permanently removed from the editorial archive. This cannot be undone.',confirmLabel:'Delete item',onConfirm:async()=>{
   try{
    const {error}=await db.from('editions').delete().eq('id',edition.id);
    if(error)notify('Edition could not be deleted: '+error.message);
    else{setEditions(old=>old.filter(x=>x.id!==edition.id));if(selected?.id===edition.id)setSelected(null);notify('Magazine item deleted.');}
   }catch(error){notify(error instanceof Error?error.message:'Magazine item could not be deleted.');}
  }});
 }

 async function runConfirmation(){if(!confirmation||confirmationBusy)return;const pending=confirmation;setConfirmationBusy(true);try{await pending.onConfirm();}catch(error){notify(error instanceof Error?error.message:'That action could not be completed.');}finally{setConfirmationBusy(false);setConfirmation(null);}}
 return <section id="magazine" className="magazine-room section">
  <div className="magazine-masthead"><div><span className="eyebrow">WORDSMITH · THE LITERARY HOUSE</span><h2>A note from <em>the editors.</em></h2><p>A place for editorial notes, reading recommendations and things worth thinking about.</p></div>{isOwner&&<div className="magazine-owner-tools"><button className="quiet" onClick={()=>startNew('issue')}><Plus size={14}/> New issue</button><button className="quiet" onClick={()=>startNew('letter')}><Feather size={14}/> Editorial letter</button><button className="quiet" onClick={()=>startNew('quote')}><Quote size={14}/> Quote</button></div>}</div>
  {editorOpen&&isOwner&&<div className="magazine-editor"><div className="magazine-editor-head"><div><span className="eyebrow">EDITORIAL DESK</span><h3>{editingId?'Edit magazine item':'Create magazine item'}</h3></div><button className="quiet" onClick={()=>setEditorOpen(false)}><X size={16}/></button></div><div className="magazine-form-grid"><label>Item type<div className="form-choice-row">{([{value:'issue',label:'Magazine issue'},{value:'letter',label:'Editorial letter'},{value:'quote',label:'Literary quote'}] as const).map(item=><button type="button" key={item.value} className={formKind===item.value?'form-choice active':'form-choice'} onClick={()=>setFormKind(item.value)}>{item.label}</button>)}</div></label>{formKind==='issue'&&<label>Issue number<input type="number" min="1" step="1" value={formNumber} onChange={e=>setFormNumber(e.target.value)}/></label>}</div><label>Title<input value={formTitle} maxLength={160} onChange={e=>setFormTitle(e.target.value)} placeholder={formKind==='issue'?'The theme or title of this issue':formKind==='letter'?'A letter from the editor':'A line worth remembering'}/></label><label>{formKind==='quote'?'Quote / text':formKind==='letter'?'Editorial letter':'Editorial introduction'}<textarea rows={5} maxLength={20000} value={formBody} onChange={e=>setFormBody(e.target.value)} placeholder="Write the editorial text in your own words…"/></label>{formKind==='issue'&&<div className="magazine-work-picker"><div><b>Curate the contents</b><small>{formWorkIds.length} works selected · only published works can be included</small></div>{works.length?works.map(work=><label key={work.work_id} className="magazine-work-option"><input type="checkbox" checked={formWorkIds.includes(work.work_id)} onChange={()=>toggleWork(work.work_id)}/><span><b>{work.title}</b><small>{work.author} · {work.category}</small></span></label>):<p className="muted">Publish works before adding them to an issue.</p>}</div>}<div className="magazine-editor-actions"><button className="quiet" onClick={()=>saveEdition(false)} disabled={saving}>Save draft</button><button className="primary" onClick={()=>saveEdition(true)} disabled={saving}><Send size={14}/> {saving?'Saving…':'Publish'}</button></div></div>}
  {selected?<div className="magazine-open-issue"><button className="browse-all" onClick={()=>setSelected(null)}><ArrowLeft size={15}/> Back to magazine</button><div className="magazine-open-layout"><div className="edition-cover edition-cover-large"><span>WORDSMITH</span><small>THE LITERARY HOUSE · ISSUE {selected.number||'—'}</small><strong>{selected.title}</strong><i>Stories · Poems · Plays</i><div className="edition-cover-mark">W.</div></div><div className="magazine-open-copy"><span className="eyebrow">ISSUE {selected.number||''} · {new Date(selected.created_at).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</span><h3>{selected.title}</h3>{selected.body&&<p className="magazine-editorial-letter">{selected.body}</p>}<div className="magazine-contents"><h4>Inside this issue</h4>{selectedWorks.length?selectedWorks.map((work,index)=><button key={work.work_id} className="magazine-content-work" onClick={()=>onOpenWork(work)}><span>{String(index+1).padStart(2,'0')}</span><div><b>{work.title}</b><small>{work.author} · {work.category}</small>{work.summary&&<p>{work.summary}</p>}</div><BookOpen size={16}/></button>):<p className="muted">The contents for this issue are being prepared.</p>}</div></div></div></div>:<>{loading?<p className="muted">Preparing the magazine shelves…</p>:issues.length?<div className="magazine-feature-grid">{issues.map((issue,index)=><button key={issue.id} className="magazine-issue-card" onClick={()=>setSelected(issue)}><div className={'edition-cover edition-cover-'+(index%3)}><span>WORDSMITH</span><small>THE LITERARY HOUSE · NO. {issue.number||'—'}</small><strong>{issue.title}</strong><i>Stories · Poems · Plays</i><div className="edition-cover-mark">W.</div></div><div className="magazine-issue-meta"><span>ISSUE {issue.number||''}</span><h3>{issue.title}</h3><small>{issue.work_ids.length} curated works · {new Date(issue.created_at).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</small></div></button>)}</div>:<div className="magazine-empty"><BookOpen size={28}/><h3>The first issue is still being written.</h3><p>Our editorial team is preparing the opening collection. The shelves will fill with curated stories, poems and plays.</p></div>}
   {(letters.length>0||quotes.length>0)&&<div className="magazine-side-contents">{letters.length>0&&<div className="magazine-letters"><span className="eyebrow">FROM THE EDITOR</span>{letters.slice(0,2).map(letter=><article key={letter.id}><h3>{letter.title}</h3><p>{letter.body}</p><small>{new Date(letter.created_at).toLocaleDateString()}</small></article>)}</div>}{quotes.length>0&&<div className="magazine-quotes"><span className="eyebrow">THE QUOTATION SHELF</span>{quotes.slice(0,3).map(quote=><blockquote key={quote.id}><Quote size={15}/><p>{quote.body}</p><cite>{quote.title}</cite></blockquote>)}</div>}</div>}
  </>}
  {isOwner&&!editorOpen&&!selected&&<div className="magazine-admin-list"><div className="magazine-admin-head"><span className="eyebrow">EDITORIAL ARCHIVE</span><button className="quiet" onClick={()=>void loadMagazine()}>Refresh</button></div>{editions.length?editions.map(edition=><article key={edition.id}><div><b>{edition.kind==='issue'?'Issue':edition.kind==='letter'?'Editorial letter':'Quote'} · {edition.title}</b><small>{edition.published?'Published':'Draft'} · {edition.kind==='issue'?'No. '+edition.number:' '}</small></div><button className="quiet" onClick={()=>editEdition(edition)}><Pencil size={14}/> Edit</button><button className="quiet" onClick={()=>setPublication(edition,!edition.published)}>{edition.published?<EyeOff size={14}/>:<Eye size={14}/>} {edition.published?'Unpublish':'Publish'}</button><button className="quiet" onClick={()=>deleteEdition(edition)}><Trash2 size={14}/></button></article>):<p className="muted">No magazine items have been created yet.</p>}</div>}
  {confirmation&&<WordsmithConfirmDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.confirmLabel} destructive busy={confirmationBusy} onCancel={()=>setConfirmation(null)} onConfirm={()=>void runConfirmation()}/>}
 </section>;
}
