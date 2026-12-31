import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Clapperboard, Plus, Save, Download, Pencil, Trash2, MessageSquare, History, FileText, X, Users, UserPlus, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import PublishedWorkCollection from './PublishedWorkCollection';
import ScreenplayEditor from './ScreenplayEditor';
import ScreenplayProductionWorkspace from './ScreenplayProductionWorkspace';
import { AlignmentType, Document, HeadingLevel, PageBreak, Packer, Paragraph, TextRun } from 'docx';

type Project = { id:string; owner_id:string; kind:'poetry'|'story'|'story_collection'|'play'|'film'; title:string; description:string; genre:string; target_parts:number; cover:string; created_at:string; updated_at:string };
type Part = { id:string; project_id:string; author_id:string; kind:'stanza'|'poem'|'chapter'|'story'|'act'|'scene'; sequence:number; title:string; genre:string; body:string; created_at:string; updated_at:string };
type Comment = { id:string; author_id:string; body:string; created_at:string };
type ProjectAsset = { id:string; project_id:string; created_by:string; asset_type:'character'|'location'|'timeline'|'research'; title:string; details:string; attachment_path:string|null; attachment_name:string|null; attachment_mime:string|null; attachment_size:number|null; sort_order:number; created_at:string; updated_at:string };
type Revision = { id:number; part_id:string; editor_id:string; title:string; body:string; genre:string; created_at:string };
type PrivateRecord = { id:string; kind:string; title:string; body:string; updated_at:string };
type ProjectInvite = { id:string; project_id:string; invitee_id:string; project_title:string; status:string; created_at:string; invitee_name?:string; invitee_photo?:string };
type ProfileMatch = { user_id:string; name:string; bio:string; photo:string };
type StudioConfirmation = {title:string;message:string;confirmLabel:string;destructive?:boolean;onConfirm:()=>Promise<void>|void;onCancel?:()=>void};

function words(value:string){return value.trim()?value.trim().split(/\s+/).length:0;}
async function extractPdfManuscript(file:File,preserveVerse:boolean):Promise<string>{
 const pdfjs=await import('pdfjs-dist');
 const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
 pdfjs.GlobalWorkerOptions.workerSrc=worker.default;
 const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
 const pages:string[]=[];
 for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
  const page=await pdf.getPage(pageNo);
  const content=await page.getTextContent();
  const rows:{y:number;items:{x:number;text:string}[]}[]=[];
  for(const item of content.items as any[]){
   if(!('str' in item)||!item.str?.trim())continue;
   const x=Number(item.transform?.[4]??0),y=Number(item.transform?.[5]??0);
   let row=rows.find(candidate=>Math.abs(candidate.y-y)<2.5);
   if(!row){row={y,items:[]};rows.push(row);}
   row.items.push({x,text:item.str});
  }
  rows.sort((a,b)=>b.y-a.y);
  const lines=rows.map(row=>({
   y:row.y,
   x:Math.min(...row.items.map(item=>item.x)),
   text:row.items.sort((a,b)=>a.x-b.x).map(item=>item.text).join(' ').replace(/\s+([,.;:!?])/g,'$1').replace(/\s{2,}/g,' ').trim()
  })).filter(row=>row.text);
  const gaps=lines.slice(1).map((line,index)=>Math.abs(lines[index].y-line.y)).filter(gap=>gap>0.5).sort((a,b)=>a-b);
  const baseline=gaps.length?gaps[Math.floor(gaps.length/2)]:12;
  const paragraphGap=Math.max(4,baseline*1.65);
  let pageText='',previous:{y:number;x:number}|null=null;
  for(const line of lines){
   if(previous){
    const gap=Math.abs(previous.y-line.y);
    if(preserveVerse)pageText+=(gap>paragraphGap?'\n\n':'\n');
    else pageText+=(gap>paragraphGap||line.x>previous.x+18?'\n\n':' ');
   }
   pageText+=line.text;
   previous={y:line.y,x:line.x};
  }
  pages.push(pageText.trim());
 }
 return pages.filter(Boolean).join('\n\n').replace(/\n{3,}/g,'\n\n').trim();
}
function docxHtmlToText(html:string,preserveVerse:boolean):string{
 const root=document.createElement('div');
 root.innerHTML=html;
 const blockTags=new Set(['P','DIV','H1','H2','H3','H4','H5','H6','LI','BLOCKQUOTE']);
 const read=(node:Node):string=>{
  if(node.nodeType===Node.TEXT_NODE)return node.textContent??'';
  if(!(node instanceof HTMLElement))return Array.from(node.childNodes).map(read).join('');
  if(node.tagName==='BR')return '\n';
  const inner=Array.from(node.childNodes).map(read).join('');
  if(blockTags.has(node.tagName)){
   const content=inner.trim();
   if(!content)return preserveVerse?'\n':'';
   return (node.tagName==='LI'?'• ':'')+content+'\n'+(preserveVerse?'':'\n');
  }
  return inner;
 };
 return Array.from(root.childNodes).map(read).join('').replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}

function wordGuidance(kind:Project['kind']){if(kind==='poetry')return {min:0,max:0,label:'No fixed word count'};if(kind==='story_collection')return {min:1500,max:5000,label:'Short story guide'};if(kind==='story')return {min:2000,max:4000,label:'Chapter guide'};if(kind==='play')return {min:1500,max:3000,label:'Act guide'};return {min:150,max:300,label:'Scene guide'};}
function screenplaySceneTemplate(){return 'INT. LOCATION - DAY\n\n';}
function screenplayLineKind(line:string):'scene'|'character'|'dialogue'|'parenthetical'|'transition'|'action'{
 if(/^ {4,}\S/.test(line))return 'dialogue';
 const value=line.trim();
 if(!value)return 'action';
 const upper=value.toLocaleUpperCase().replace(/\s/g,'');
 if(upper.startsWith('INT.')||upper.startsWith('EXT.')||upper.startsWith('INT/EXT.')||upper.startsWith('I/E.'))return 'scene';
 if(['CUT TO:','FADE IN:','FADE OUT','DISSOLVE TO:','SMASH CUT TO:','MATCH CUT TO:','WIPE TO:'].some(prefix=>upper.startsWith(prefix)))return 'transition';
 if(value.startsWith('(')&&value.endsWith(')'))return 'parenthetical';
 if(value===upper&&/[A-Z]/.test(value)&&value.length<=36&&!/[.!?]$/.test(value))return 'character';
 return 'action';
}
function screenplayDocParagraph(line:string){
 const kind=screenplayLineKind(line);
 const text=line.trim()||' ';
 const run=new TextRun({text,font:'Courier New',size:24,bold:kind==='scene'||kind==='character'||kind==='transition'});
 const base={children:[run],spacing:{line:240,after:kind==='scene'?180:kind==='action'?100:0},keepLines:true};
 if(kind==='scene')return new Paragraph({...base,keepNext:true});
 if(kind==='character')return new Paragraph({...base,alignment:AlignmentType.CENTER,spacing:{before:120,line:240,after:0},keepNext:true});
 if(kind==='dialogue')return new Paragraph({...base,indent:{left:1800,right:1800}});
 if(kind==='parenthetical')return new Paragraph({...base,indent:{left:1440,right:1440},keepNext:true});
 if(kind==='transition')return new Paragraph({...base,alignment:AlignmentType.RIGHT,spacing:{before:120,line:240,after:180}});
 return new Paragraph(base);
}
function projectLabel(kind:Project['kind']){return kind==='poetry'?'Poetry collection':kind==='story_collection'?'Short story collection':kind==='play'?'Stage play':kind==='film'?'Film / screenplay':'Story / novel';}
function partLabel(kind:Project['kind']){return kind==='poetry'?'poem':kind==='story_collection'?'short story':kind==='play'?'act':kind==='film'?'scene':'chapter';}
function partPlural(kind:Project['kind']){return kind==='poetry'?'poems':kind==='story_collection'?'short stories':kind==='play'?'acts':kind==='film'?'scenes':'chapters';}
function partKind(kind:Project['kind']):Part['kind']{return kind==='poetry'?'poem':kind==='story_collection'?'story':kind==='play'?'act':kind==='film'?'scene':'chapter';}
type CollectionGenre = {label:string;value:string};
const COLLECTION_GENRES: {poetry:CollectionGenre[];story_collection:CollectionGenre[]} = {
 poetry:[{label:'General poetry',value:'Poetry'},{label:'Love poetry',value:'Poetry: Love poetry'},{label:'Sadness & grief',value:'Poetry: Sadness & grief'},{label:'Hope & resilience',value:'Poetry: Hope & resilience'},{label:'Nature & seasons',value:'Poetry: Nature & seasons'},{label:'Faith & spirituality',value:'Poetry: Faith & spirituality'},{label:'Identity & belonging',value:'Poetry: Identity & belonging'},{label:'Social & political',value:'Poetry: Social & political'},{label:'Humour & satire',value:'Poetry: Humour & satire'},{label:'Spoken word',value:'Poetry: Spoken word'},{label:'Song lyrics',value:'Poetry: Song lyrics'},{label:'Narrative poetry',value:'Poetry: Narrative poetry'},{label:'Epic & mythic verse',value:'Poetry: Epic & mythic verse'},{label:'Experimental & visual',value:'Poetry: Experimental & visual'}],
 story_collection:[{label:'General short story',value:'Short story'},{label:'Romance',value:'Stories: Romance'},{label:'Mystery & crime',value:'Stories: Mystery & crime'},{label:'Thriller & suspense',value:'Stories: Thriller & suspense'},{label:'Fantasy',value:'Stories: Fantasy'},{label:'Science fiction',value:'Stories: Science fiction'},{label:'Horror & gothic',value:'Stories: Horror & gothic'},{label:'Historical fiction',value:'Stories: Historical fiction'},{label:'Political & social fiction',value:'Stories: Political & social fiction'},{label:'Adventure',value:'Stories: Adventure'},{label:'Young adult fiction',value:'Stories: Young adult fiction'},{label:'Children’s stories',value:"Children's"},{label:'Fables & folktales',value:'Stories: Fables & folktales'}]
};
const isCollectionKind=(kind:Project['kind']):kind is 'poetry'|'story_collection'=>kind==='poetry'||kind==='story_collection';
function downloadText(name:string,value:string){
 const safe=name.replace(/[^a-z0-9-_]+/gi,'-').replace(/^-|-$/g,'').slice(0,80)||'wordsmith-manuscript';
 const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=safe+'.txt';document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function CreativeStudio({userId,notify}:{userId:string;notify:(message:string)=>void}){
 const [projects,setProjects]=useState<Project[]>([]);
 const [projectId,setProjectId]=useState('');
 const [parts,setParts]=useState<Part[]>([]);
 const [comments,setComments]=useState<Comment[]>([]);
 const [assets,setAssets]=useState<ProjectAsset[]>([]);
 const [assetType,setAssetType]=useState<ProjectAsset['asset_type']>('character');
 const [assetTitle,setAssetTitle]=useState('');
 const [assetDetails,setAssetDetails]=useState('');
 const [assetFile,setAssetFile]=useState<File|null>(null);
 const [assetInputKey,setAssetInputKey]=useState(0);
 const [assetFileBusy,setAssetFileBusy]=useState(false);
 const [revisions,setRevisions]=useState<Revision[]>([]);
 const [privateRecords,setPrivateRecords]=useState<PrivateRecord[]>([]);
 const [projectInvites,setProjectInvites]=useState<ProjectInvite[]>([]);
 const [pendingInvites,setPendingInvites]=useState<ProjectInvite[]>([]);
 const [inviteSearch,setInviteSearch]=useState('');
 const [profileMatches,setProfileMatches]=useState<ProfileMatch[]>([]);
 const [inviteBusy,setInviteBusy]=useState(false);
 const [busy,setBusy]=useState(false);const [exportingDocx,setExportingDocx]=useState(false);
 const [kind,setKind]=useState<Project['kind']>('poetry');
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [genre,setGenre]=useState('');
 const [target,setTarget]=useState('30');
 const [partTitle,setPartTitle]=useState('');
 const [partBody,setPartBody]=useState('');
 const [newDraftStatus,setNewDraftStatus]=useState('No unsaved section draft yet.');
 const [newDraftReadyFor,setNewDraftReadyFor]=useState('');
 const [studioConfirmation,setStudioConfirmation]=useState<StudioConfirmation|null>(null);
 const [studioConfirmationBusy,setStudioConfirmationBusy]=useState(false);
 const [partGenre,setPartGenre]=useState('Poetry');
 const [importingPart,setImportingPart]=useState(false);
 const [editing,setEditing]=useState<Part|null>(null);
 const [editTitle,setEditTitle]=useState('');
 const [editBody,setEditBody]=useState('');
 const [editGenre,setEditGenre]=useState('');
 const [editDraftStatus,setEditDraftStatus]=useState('Device recovery is ready while you edit.');
 const [focusMode,setFocusMode]=useState<'edit'|'new'|null>(null);
 const [focusFont,setFocusFont]=useState<'serif'|'sans'|'mono'>('serif');
 const [focusSize,setFocusSize]=useState('18');
 const [wordMin,setWordMin]=useState('2000');
 const [wordMax,setWordMax]=useState('4000');
 const [wordTargetReadyFor,setWordTargetReadyFor]=useState('');
 const [loglineDraft,setLoglineDraft]=useState('');
 const [comment,setComment]=useState('');
 const [privateKind,setPrivateKind]=useState<'poem'|'note'|'character'>('poem');
 const [privateTitle,setPrivateTitle]=useState('');
 const [privateBody,setPrivateBody]=useState('');

 const loadProjects=useCallback(async()=>{
  if(!supabase)return;
  const {data,error}=await supabase.from('studio_projects').select('*').order('updated_at',{ascending:false});
  if(error){notify('Creative Studio could not load: '+error.message);return;}
  setProjects((data??[]) as Project[]);
 },[notify]);
 const loadProject=useCallback(async(id:string)=>{
  if(!supabase||!id)return;
  const [p,c,i,a]=await Promise.all([
   supabase.from('studio_parts').select('*').eq('project_id',id).order('sequence'),
   supabase.from('studio_project_comments').select('*').eq('project_id',id).order('created_at',{ascending:false}).limit(80),
   supabase.from('studio_project_invites').select('id,project_id,invitee_id,project_title,status,created_at').eq('project_id',id).order('created_at',{ascending:false}).limit(30),
   supabase.from('studio_project_assets').select('*').eq('project_id',id).order('created_at',{ascending:false}).limit(200)
  ]);
  if(p.error){notify('Project sections could not load: '+p.error.message);return;}
  const loaded=(p.data??[]) as Part[];
  setParts(loaded);
  setComments((c.data??[]) as Comment[]);
  if(a.error){notify('Project boards could not load: '+a.error.message);setAssets([]);}
  else setAssets((a.data??[]) as ProjectAsset[]);
  const invites=(i.data??[]) as ProjectInvite[];
  if(invites.length){
   const {data:profiles}=await supabase.from('profiles').select('user_id,name,photo').in('user_id',invites.map(x=>x.invitee_id));
   const byId=new Map((profiles??[]).map((x:any)=>[x.user_id,x]));
   setProjectInvites(invites.map(invite=>({...invite,invitee_name:(byId.get(invite.invitee_id) as any)?.name||'WORDSMITH member',invitee_photo:(byId.get(invite.invitee_id) as any)?.photo||''})));
  }else setProjectInvites([]);
  if(loaded.length){
   const {data:r,error}=await supabase.from('studio_part_revisions').select('*').in('part_id',loaded.map(x=>x.id)).order('created_at',{ascending:false}).limit(100);
   if(!error)setRevisions((r??[]) as Revision[]);
   else setRevisions([]);
  }else setRevisions([]);
 },[notify]);
 const loadPendingInvites=useCallback(async()=>{if(!supabase)return;const {data,error}=await supabase.from('studio_project_invites').select('id,project_id,invitee_id,project_title,status,created_at').eq('invitee_id',userId).eq('status','pending').order('created_at',{ascending:false}).limit(30);if(error){notify('Invitations could not load: '+error.message);return;}setPendingInvites((data??[]) as ProjectInvite[]);},[userId,notify]);
 const loadPrivate=useCallback(async()=>{
  if(!supabase)return;
  const {data,error}=await supabase.from('studio').select('id,kind,title,body,updated_at').eq('user_id',userId).order('updated_at',{ascending:false}).limit(100);
  if(error){notify('Private writing desk could not load: '+error.message);return;}
  setPrivateRecords((data??[]) as PrivateRecord[]);
 },[userId,notify]);
 useEffect(()=>{void loadProjects();void loadPrivate();void loadPendingInvites();},[loadProjects,loadPrivate,loadPendingInvites]);
 useEffect(()=>{setAssetFile(null);setAssetInputKey(value=>value+1);if(projectId&&projectId!=='new'){setProjectInvites([]);setProfileMatches([]);void loadProject(projectId);}else{setParts([]);setComments([]);setAssets([]);setRevisions([]);setProjectInvites([]);setProfileMatches([]);}},[projectId,loadProject]);

 const selected=projects.find(p=>p.id===projectId)||null;
 useEffect(()=>{if(!selected)return;setWordTargetReadyFor('');const guide=wordGuidance(selected.kind);setWordMin(String(guide.min));setWordMax(String(guide.max));setLoglineDraft(selected.description||'');try{const raw=localStorage.getItem('wordsmith:studio-word-target:'+userId+':'+selected.id);if(raw){const saved=JSON.parse(raw);if(Number.isInteger(saved.min)&&saved.min>=0)setWordMin(String(saved.min));if(Number.isInteger(saved.max)&&saved.max>=0)setWordMax(String(saved.max));}}catch{}setWordTargetReadyFor(selected.id);},[selected?.id,userId]);
 useEffect(()=>{if(!selected||wordTargetReadyFor!==selected.id)return;const min=Number(wordMin),max=Number(wordMax);if(!Number.isInteger(min)||!Number.isInteger(max)||min<0||max<0||max>100000||(max>0&&min>max))return;try{localStorage.setItem('wordsmith:studio-word-target:'+userId+':'+selected.id,JSON.stringify({min,max}));}catch{}},[selected?.id,wordMin,wordMax,userId,wordTargetReadyFor]);
 useEffect(()=>{
  if(!selected)return;
  const key=`wordsmith:studio-new-draft:${userId}:${selected.id}`;
  setNewDraftReadyFor('');
  setNewDraftStatus('Checking this device for an unsaved section…');
  setPartTitle('');
  setPartBody('');
  try{
   const raw=localStorage.getItem(key);
   if(!raw){setNewDraftStatus('No unsaved section draft yet.');}
   else{
    const draft=JSON.parse(raw);
    if(typeof draft?.body==='string'&&draft.body.trim()&&draft.savedAt>Date.now()-1000*60*60*24*30){
     setPartTitle(typeof draft.title==='string'?draft.title:'');
     setPartBody(draft.body);
     if(typeof draft.genre==='string')setPartGenre(draft.genre);
     setNewDraftStatus('Recovered from this device. Save to WORDSMITH to keep this section in your project.');
    }else{
     localStorage.removeItem(key);
     setNewDraftStatus('The previous local draft had expired and was cleared.');
    }
   }
  }catch{
   setNewDraftStatus('Local recovery could not be read. Your saved manuscript is unchanged.');
   notify('The local section backup could not be read. Your saved manuscript is unchanged.');
  }finally{setNewDraftReadyFor(selected.id);}
 },[selected?.id,userId]);
 useEffect(()=>{
  if(!selected||newDraftReadyFor!==selected.id)return;
  const key=`wordsmith:studio-new-draft:${userId}:${selected.id}`;
  if(!partTitle.trim()&&!partBody.trim()){
   try{localStorage.removeItem(key);setNewDraftStatus('No unsaved section draft yet.');}
   catch{setNewDraftStatus('Could not clear the local draft from this device.');}
   return;
  }
  setNewDraftStatus('Backing up on this device…');
  const timer=window.setTimeout(()=>{
   try{localStorage.setItem(key,JSON.stringify({title:partTitle,body:partBody,genre:partGenre,savedAt:Date.now()}));setNewDraftStatus('Draft backed up on this device');}
   catch{setNewDraftStatus('Device backup unavailable. Save this section to WORDSMITH before leaving.');}
  },800);
  return()=>window.clearTimeout(timer);
 },[selected?.id,partTitle,partBody,partGenre,userId,newDraftReadyFor]);
 useEffect(()=>{if(selected?.kind==='poetry')setPartGenre('Poetry');else if(selected?.kind==='story_collection')setPartGenre('Short story');},[selected?.kind]);
 useEffect(()=>{
  if(!editing)return;
  setEditDraftStatus('Backing up…');
  const key=`wordsmith:studio-draft:${userId}:${editing.id}`;
  const timer=window.setTimeout(()=>{
   try{
    localStorage.setItem(key,JSON.stringify({title:editTitle,body:editBody,genre:editGenre,baseUpdatedAt:editing.updated_at,savedAt:Date.now()}));
    setEditDraftStatus('Draft backed up on this device');
   }catch{setEditDraftStatus('Device backup unavailable. Save your revision to WORDSMITH.');}
  },800);
  return()=>window.clearTimeout(timer);
 },[editing?.id,editing?.updated_at,editTitle,editBody,editGenre,userId]);
 const nextSequence=useMemo(()=>parts.reduce((n,p)=>Math.max(n,p.sequence),0)+1,[parts]);
 async function searchProfiles(){
  if(!supabase||inviteSearch.trim().length<2){setProfileMatches([]);return;}
  const {data,error}=await supabase.from('profiles').select('user_id,name,bio,photo').ilike('name','%'+inviteSearch.trim()+'%').neq('user_id',userId).limit(8);
  if(error){notify('Writer search failed: '+error.message);return;}
  setProfileMatches((data??[]) as ProfileMatch[]);
 }
 async function inviteMember(profile:ProfileMatch){
  if(!supabase||!selected)return;
  if(projectInvites.some(x=>x.invitee_id===profile.user_id&&['pending','accepted'].includes(x.status)))return notify('This writer has already been invited to this project.');
  setInviteBusy(true);
  const {data,error}=await supabase.from('studio_project_invites').insert({project_id:selected.id,inviter_id:userId,invitee_id:profile.user_id,project_title:selected.title,status:'pending'}).select('id,project_id,invitee_id,project_title,status,created_at').single();
  if(error)notify(error.code==='23505'?'An invitation is already pending for this writer.':'Invitation could not be sent: '+error.message);
  else{notify('Invitation sent to '+profile.name+'.');setInviteSearch('');setProfileMatches([]);setProjectInvites(old=>[{...(data as ProjectInvite),invitee_name:profile.name,invitee_photo:profile.photo},...old]);}
  setInviteBusy(false);
 }
 async function respondToInvite(invite:ProjectInvite,decision:'accepted'|'declined'){
  if(!supabase)return;
  setInviteBusy(true);
  const {data,error}=await supabase.from('studio_project_invites').update({status:decision}).eq('id',invite.id).eq('status','pending').select('id').maybeSingle();
  if(error||!data){notify(error?'Invitation response failed: '+error.message:'This invitation is no longer pending. Refresh your invitations.');setInviteBusy(false);return;}
  notify(decision==='accepted'?'You joined '+invite.project_title+'.':'Invitation declined.');
  await loadPendingInvites();
  if(decision==='accepted'){await loadProjects();setProjectId(invite.project_id);await loadProject(invite.project_id);}
  setInviteBusy(false);
 }
 const totalWords=useMemo(()=>words(parts.map(p=>p.body).join(' ')),[parts]);
 const preflight=useMemo(()=>{
  const names=parts.map(part=>part.title.trim().toLocaleLowerCase()).filter(Boolean);
  const duplicateNames=names.filter((name,index)=>names.indexOf(name)!==index);
  const emptySections=parts.filter(part=>!part.body.trim()).length;
  const shortSections=parts.filter(part=>{const count=words(part.body);return count>0&&count<80;}).length;
  const longSections=parts.filter(part=>words(part.body)>6000).length;
  const checks=[
   {label:'Project title',ok:Boolean(selected?.title.trim()),detail:selected?.title.trim()?'A working title is in place.':'Add a title so exports and project records are identifiable.'},
   {label:'Project description',ok:Boolean(selected?.description.trim()),detail:selected?.description.trim()?'A premise or development note is recorded.':'Add a short premise, logline or purpose for future reference.'},
   {label:'Manuscript sections',ok:parts.length>0,detail:parts.length?parts.length+' sections are saved in the binder.':'Add the first chapter, scene, act or stanza.'},
   {label:'Section titles',ok:parts.length>0&&duplicateNames.length===0&&parts.every(part=>part.title.trim()),detail:!parts.length?'Section titles will be checked once you add material.':duplicateNames.length?duplicateNames.length+' repeated section title(s) found.':parts.some(part=>!part.title.trim())?'One or more sections need a title.':'Every saved section has a distinct title.'},
   {label:'Empty sections',ok:emptySections===0,detail:emptySections?emptySections+' section(s) have no manuscript text.':'No empty sections detected.'},
   {label:'Very short sections',ok:shortSections===0,detail:shortSections?shortSections+' section(s) contain fewer than 80 words. Check whether they are intentional.':'No unusually short sections detected.'},
   {label:'Long sections',ok:longSections===0,detail:longSections?longSections+' section(s) exceed 6,000 words. Check navigation and export formatting.':'No section exceeds 6,000 words.'},
   {label:'Section target',ok:parts.length>=Math.max(1,selected?.target_parts??1),detail:parts.length+' of '+(selected?.target_parts??1)+' planned sections saved.'}
  ];
  return {checks,passed:checks.filter(check=>check.ok).length,words:totalWords,minutes:Math.max(1,Math.ceil(totalWords/220)),duplicateNames};
 },[selected,parts,totalWords]);

 async function saveLogline(){if(!supabase||!selected||selected.kind!=='film')return;const {error}=await supabase.from('studio_projects').update({description:loglineDraft.trim(),updated_at:new Date().toISOString()}).eq('id',selected.id).eq('owner_id',userId);if(error){notify('Logline could not be saved: '+error.message);return;}setProjects(old=>old.map(item=>item.id===selected.id?{...item,description:loglineDraft.trim(),updated_at:new Date().toISOString()}:item));notify('Screenplay logline saved.');}
 async function createProject(){
  if(!supabase||!title.trim())return notify('Give the project a title first.');
  const count=Number(target);
  if(!Number.isInteger(count)||count<1||count>1000)return notify('Set a section target between 1 and 1,000.');
  setBusy(true);
  const {data,error}=await supabase.from('studio_projects').insert({owner_id:userId,kind,title:title.trim(),description:description.trim(),genre:genre.trim(),target_parts:count}).select('*').single();
  if(error)notify('Project could not be created: '+error.message);
  else{setProjects(old=>[data as Project,...old]);setProjectId(data.id);setTitle('');setDescription('');setGenre('');notify('Your project workspace is ready.');}
  setBusy(false);
 }

 async function processImportedFile(file:File,target:'new'|'edit',input:HTMLInputElement){
  setImportingPart(true);
  try{
   const lower=file.name.toLowerCase();
   const isPdf=lower.endsWith('.pdf'),isDocx=lower.endsWith('.docx');
   const preserveVerse=selected?.kind==='poetry';
   let text='';
   if(isPdf)text=await extractPdfManuscript(file,preserveVerse);
   else if(isDocx){
    const mammoth=await import('mammoth');
    const result=await mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()});
    text=docxHtmlToText(result.value,preserveVerse);
   }else text=(await file.text()).replace(/\\r\\n?/g,'\\n').replace(/\\u0000/g,'');
   if(!text.trim())throw new Error('No readable text was found. Scanned PDFs need OCR before they can be imported.');
   if(target==='edit')setEditBody(text);else setPartBody(text);
   notify((preserveVerse?'Poem':'Story')+' imported. '+(preserveVerse?'Verse line breaks and stanza spacing were retained where present.':'The text has been arranged as clean paragraphs, independent of the PDF page design.')+' Review it before saving.');
  }catch(error){notify(error instanceof Error?'Import failed: '+error.message:'Import failed.');}
  finally{setImportingPart(false);input.value='';}
 }
 async function importPartFile(event:React.ChangeEvent<HTMLInputElement>,target:'new'|'edit'){
  const input=event.currentTarget;
  const file=input.files?.[0];if(!file)return;
  const lower=file.name.toLowerCase();
  const isPdf=lower.endsWith('.pdf'),isDocx=lower.endsWith('.docx'),isTxt=lower.endsWith('.txt');
  if(!isPdf&&!isDocx&&!isTxt){notify('Choose a PDF, DOCX or TXT manuscript.');input.value='';return;}
  if(file.size>25*1024*1024){notify('Choose a manuscript file under 25 MB.');input.value='';return;}
  const current=target==='edit'?editBody:partBody;
  if(current.trim()){
   setStudioConfirmation({
    title:'Replace the text in this editor?',
    message:'The imported manuscript will replace the text currently in this editor. Your saved version remains unchanged until you save this edit.',
    confirmLabel:'Replace text',
    onConfirm:()=>processImportedFile(file,target,input),
    onCancel:()=>{input.value='';}
   });
   return;
  }
  await processImportedFile(file,target,input);
 }
 async function addPart(){
  if(!supabase||!selected)return;
  if(!partTitle.trim()||!partBody.trim())return notify('Add a section title and manuscript text.');
  setBusy(true);
  const {data,error}=await supabase.from('studio_parts').insert({project_id:selected.id,author_id:userId,kind:partKind(selected.kind),sequence:nextSequence,title:partTitle.trim(),genre:isCollectionKind(selected.kind)?partGenre:'',body:partBody}).select('*').single();
  if(error)notify('Section could not be saved: '+error.message);
  else{setParts(old=>[...old,data as Part].sort((a,b)=>a.sequence-b.sequence));try{localStorage.removeItem(`wordsmith:studio-new-draft:${userId}:${selected.id}`);}catch{}setPartTitle('');setPartBody('');setFocusMode(null);await supabase.from('studio_projects').update({updated_at:new Date().toISOString()}).eq('id',selected.id);notify((selected.kind==='poetry'?'Poem':selected.kind==='story_collection'?'Short story':'Section')+' saved to your collection.');}
  setBusy(false);
 }
 function beginEdit(part:Part){
  let title=part.title,body=part.body,genre=part.genre||'';
  try{
   const raw=localStorage.getItem(`wordsmith:studio-draft:${userId}:${part.id}`);
   if(raw){
    const draft=JSON.parse(raw);
    if(draft?.baseUpdatedAt===part.updated_at&&typeof draft.body==='string'&&draft.savedAt>Date.parse(part.updated_at||'')){
     title=draft.title||title;body=draft.body;genre=draft.genre||genre;notify('A newer unsaved draft was restored from this device.');
    }else if(draft?.baseUpdatedAt!==part.updated_at){notify('An older device backup exists, but this section has changed on the server. It was not restored automatically.');}
   }
  }catch{notify('The local recovery copy could not be read. The saved manuscript remains unchanged.');}
  setEditing(part);setEditTitle(title);setEditBody(body);setEditGenre(genre);
 }
 async function saveEdit(){
  if(!supabase||!editing||!editTitle.trim()||!editBody.trim())return notify('A title and text are required.');
  setBusy(true);
  const {data,error}=await supabase.from('studio_parts').update({title:editTitle.trim(),body:editBody,genre:editGenre,updated_at:new Date().toISOString()}).eq('id',editing.id).eq('updated_at',editing.updated_at).select('*').maybeSingle();
  if(error||!data){notify(error?'Revision failed: '+error.message:'This section changed elsewhere. Reload it before editing again.');setBusy(false);return;}
  setParts(old=>old.map(p=>p.id===editing.id?data as Part:p));
  try{localStorage.removeItem(`wordsmith:studio-draft:${userId}:${editing.id}`);}catch{}
  setEditing(null);setFocusMode(null);
  const {data:r,error:revisionError}=await supabase.from('studio_part_revisions').select('*').eq('part_id',editing.id).order('created_at',{ascending:false}).limit(50);
  if(revisionError)notify('Saved, but revision history could not refresh: '+revisionError.message);
  else{setRevisions((r??[]) as Revision[]);notify('Saved. The previous version is in revision history.');}
  setBusy(false);
 }
 async function restoreRevision(revision:Revision){
  if(!supabase||!selected)return;
  const db=supabase;
  const part=parts.find(item=>item.id===revision.part_id);
  if(!part){notify('This section is no longer in the current project. Refresh the project and try again.');return;}
  setStudioConfirmation({
   title:'Restore this earlier version?',
   message:'The current version will first be saved in revision history. The selected earlier version will then become the current text.',
   confirmLabel:'Restore version',
   onConfirm:async()=>{
    setBusy(true);
    try{
     const {data,error}=await db.from('studio_parts').update({title:revision.title,body:revision.body,genre:revision.genre||'',updated_at:new Date().toISOString()}).eq('id',part.id).eq('updated_at',part.updated_at).select('*').maybeSingle();
     if(error||!data){notify(error?'Could not restore this version: '+error.message:'This section changed elsewhere. Refresh the project before restoring a version.');return;}
     setParts(old=>old.map(item=>item.id===part.id?data as Part:item));
     const partIds=parts.map(item=>item.id);
     const {data:history,error:historyError}=partIds.length?await db.from('studio_part_revisions').select('*').in('part_id',partIds).order('created_at',{ascending:false}).limit(100):{data:[],error:null};
     if(historyError)notify('Version restored, but revision history could not refresh: '+historyError.message);
     else{setRevisions((history??[]) as Revision[]);notify('Earlier version restored. The version you replaced is preserved in revision history.');}
    }finally{setBusy(false);}
   }
  });
 }
 async function deletePart(part:Part){
  if(!supabase)return;
  const db=supabase;
  setStudioConfirmation({title:'Delete this section?',message:'“'+(part.title||'Untitled section')+'” will be removed from this project. This action cannot be undone.',confirmLabel:'Delete section',destructive:true,onConfirm:async()=>{
   const {error}=await db.from('studio_parts').delete().eq('id',part.id);
   if(error)notify('Could not delete section: '+error.message);
   else{setParts(old=>old.filter(p=>p.id!==part.id));notify('Section deleted. Other sections remain intact.');}
  }});
 }
 async function saveAsset(){
  if(!supabase||!selected||assetFileBusy)return;
  if(!assetTitle.trim())return notify('Give this board entry a title.');
  if(assetDetails.trim().length>12000)return notify('Keep this entry under 12,000 characters.');
  let attachmentPath:string|null=null;
  let attachmentMime:string|null=null;
  if(assetFile){
   const lower=assetFile.name.toLowerCase();
   const mimeByExtension:Record<string,string>={'.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.txt':'text/plain','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
   const extension=Object.keys(mimeByExtension).find(ext=>lower.endsWith(ext));
   if(!extension)return notify('Attach a PDF, DOCX, TXT, JPG, PNG or WEBP file.');
   if(assetFile.size>25*1024*1024)return notify('Project attachments must be smaller than 25 MB.');
   attachmentMime=mimeByExtension[extension];
  }
  setBusy(true);
  try{
   if(assetFile){
    const safeName=assetFile.name.replace(/[^a-zA-Z0-9._-]+/g,'_').slice(-100)||'attachment';
    attachmentPath=userId+'/project-assets/'+selected.id+'/'+crypto.randomUUID()+'-'+safeName;
    const {error:uploadError}=await supabase.storage.from('manuscripts').upload(attachmentPath,assetFile,{contentType:attachmentMime||assetFile.type||'application/octet-stream',upsert:false});
    if(uploadError)throw new Error('Attachment upload failed: '+uploadError.message);
   }
   const {data,error}=await supabase.from('studio_project_assets').insert({
    project_id:selected.id,created_by:userId,asset_type:assetType,title:assetTitle.trim(),details:assetDetails.trim(),
    attachment_path:attachmentPath,attachment_name:assetFile?.name??null,attachment_mime:attachmentMime,attachment_size:assetFile?.size??null
   }).select('*').single();
   if(error){
    if(attachmentPath)await supabase.storage.from('manuscripts').remove([attachmentPath]);
    throw new Error('Project board entry could not be saved: '+error.message);
   }
   setAssets(old=>[data as ProjectAsset,...old]);setAssetTitle('');setAssetDetails('');setAssetFile(null);setAssetInputKey(value=>value+1);
   notify(assetFile?'Project board entry and attachment saved.':'Saved to the project board.');
  }catch(error){notify(error instanceof Error?error.message:'Project board entry could not be saved.');}
  finally{setBusy(false);}
 }
 async function downloadAsset(asset:ProjectAsset){
  if(!supabase||!asset.attachment_path||assetFileBusy)return;
  setAssetFileBusy(true);
  try{
   const {data,error}=await supabase.storage.from('manuscripts').createSignedUrl(asset.attachment_path,60,{download:asset.attachment_name||true});
   if(error||!data?.signedUrl){notify('Attachment could not be opened: '+(error?.message||'No download link was returned.'));return;}
   const link=document.createElement('a');link.href=data.signedUrl;link.target='_blank';link.rel='noopener noreferrer';link.download=asset.attachment_name||'';document.body.appendChild(link);link.click();link.remove();
  }catch(error){notify(error instanceof Error?'Attachment could not be opened: '+error.message:'Attachment could not be opened.');}
  finally{setAssetFileBusy(false);}
 }
 async function deleteAsset(asset:ProjectAsset){
  if(!supabase)return;
  const db=supabase;
  setStudioConfirmation({title:'Delete this project board entry?',message:'“'+asset.title+'” and its linked attachment will be removed from this private project board.',confirmLabel:'Delete entry',destructive:true,onConfirm:async()=>{
   const {error}=await db.from('studio_project_assets').delete().eq('id',asset.id);
   if(error){notify('This board entry could not be deleted: '+error.message);return;}
   setAssets(old=>old.filter(item=>item.id!==asset.id));
   if(asset.attachment_path){
    const {error:removeError}=await db.storage.from('manuscripts').remove([asset.attachment_path]);
    if(removeError)notify('Board entry deleted, but its stored attachment could not be removed: '+removeError.message);
   }
  }});
 }
 async function addComment(){
  if(!supabase||!selected||!comment.trim())return;
  const {data,error}=await supabase.from('studio_project_comments').insert({project_id:selected.id,author_id:userId,body:comment.trim()}).select('*').single();
  if(error)notify('Discussion comment failed: '+error.message);
  else{setComments(old=>[data as Comment,...old]);setComment('');}
 }
 async function savePrivate(){
  if(!supabase||!privateTitle.trim()||!privateBody.trim())return notify('Add a title and some text.');
  const {data,error}=await supabase.from('studio').insert({user_id:userId,kind:privateKind,title:privateTitle.trim(),body:privateBody}).select('id,kind,title,body,updated_at').single();
  if(error)notify('Private draft could not be saved: '+error.message);
  else{setPrivateRecords(old=>[data as PrivateRecord,...old]);setPrivateTitle('');setPrivateBody('');notify('Saved privately to your writing desk.');}
 }
 async function deletePrivate(item:PrivateRecord){
  if(!supabase)return;
  const db=supabase;
  setStudioConfirmation({title:'Delete this private item?',message:'“'+item.title+'” will be permanently removed from your private writing desk.',confirmLabel:'Delete item',destructive:true,onConfirm:async()=>{
   const {error}=await db.from('studio').delete().eq('id',item.id).eq('user_id',userId);
   if(error)notify('Could not delete item: '+error.message);else setPrivateRecords(old=>old.filter(x=>x.id!==item.id));
  }});
 }
 async function exportProjectDocx(){
  if(!selected||!parts.length||exportingDocx)return;
  setExportingDocx(true);
  try{
   const title=selected.title||'Untitled project';
   const children:Paragraph[]=[
    new Paragraph({children:[new TextRun({text:title,font:'Georgia',bold:true,size:36})],alignment:AlignmentType.CENTER,spacing:{after:300}}),
    new Paragraph({children:[new TextRun({text:selected.description||'WORDSMITH Creative Studio project',font:'Times New Roman',italics:true,size:22})],alignment:AlignmentType.CENTER,spacing:{after:600}})
   ];
   for(const part of [...parts].sort((a,b)=>a.sequence-b.sequence)){
    if(selected.kind==='film'){
     if(part.sequence===Math.min(...parts.map(item=>item.sequence)))children.push(new Paragraph({children:[new PageBreak()]}));
     for(const line of (part.body||'').replace(/\r\n/g,'\n').split('\n'))children.push(screenplayDocParagraph(line));
    }else{
     const label=(partLabel(selected.kind).toUpperCase()+' ')+part.sequence+' · '+part.title+(part.genre?' · '+part.genre:'');
     children.push(new Paragraph({text:label,heading:HeadingLevel.HEADING_1,spacing:{before:360,after:180},keepNext:true}));
     for(const line of (part.body||'').replace(/\r\n/g,'\n').split('\n')){
      children.push(new Paragraph({children:[new TextRun({text:line||' ',font:'Times New Roman',size:24})],spacing:{line:360,after:0},keepLines:true}));
     }
    }
   }
   const pageMargins=selected.kind==='film'?{top:1440,right:1440,bottom:1440,left:2160}:{top:1440,right:1440,bottom:1440,left:1440};
   const doc=new Document({creator:'WORDSMITH',title,subject:selected.kind==='film'?'Screenplay':selected.kind==='play'?'Stage play':selected.kind==='poetry'?'Poetry collection':'Manuscript',description:'Project export from WORDSMITH Creative Studio.',sections:[{properties:{page:{margin:pageMargins}},children}]});
   const blob=await Packer.toBlob(doc);
   const url=URL.createObjectURL(blob);
   const link=document.createElement('a');link.href=url;link.download=(title.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'wordsmith-project')+'.docx';
   document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);
   notify('Complete project exported as a Word document. Chapter and scene headings and manuscript line breaks are included.');
  }catch(error){notify(error instanceof Error?'Word export failed: '+error.message:'Word export failed.');}
  finally{setExportingDocx(false);}
 }
 function exportProject(){
  if(!selected)return;
  const text=[selected.title,selected.description,...parts.map(p=>(partLabel(selected.kind).toUpperCase()+' ')+p.sequence+'\n'+p.title+'\n\n'+p.body)].filter(Boolean).join('\n\n');
  downloadText(selected.title+'-manuscript',text);
 }

 async function runStudioConfirmation(){
  if(!studioConfirmation||studioConfirmationBusy)return;
  const pending=studioConfirmation;
  setStudioConfirmationBusy(true);
  try{await pending.onConfirm();}
  catch(error){notify(error instanceof Error?'That action could not be completed: '+error.message:'That action could not be completed.');}
  finally{setStudioConfirmationBusy(false);setStudioConfirmation(null);}
 }

 return <section className="creative-studio">
  <div className="creative-heading"><div><span className="eyebrow">YOUR WRITING DESK</span><h2>Creative <em>Studio.</em></h2><p>Keep your drafts, chapters, scenes, characters and research together, away from your published work.</p></div><div className="creative-heading-actions"><button type="button" className="screenplay-quickstart" onClick={()=>{setKind('film');setTitle('');setDescription('');setGenre('');setTarget('90');setPartTitle('');setPartBody('');setEditing(null);setFocusMode(null);setProjectId('new');}}><Clapperboard size={16}/> Create screenplay</button><span className="creative-private">PRIVATE UNTIL YOU SHARE</span></div></div>
  <div className="creative-columns">
   <aside className="creative-sidebar"><h3>Your projects</h3>{projects.map(p=><button key={p.id} className={projectId===p.id?'creative-project active':'creative-project'} onClick={()=>setProjectId(p.id)}><span>{p.kind==='film'?<Clapperboard size={16}/>:<BookOpen size={16}/>}</span><b>{p.title}</b><small>{projectLabel(p.kind)}</small></button>)}{!projects.length&&<p className="muted">You haven't started a project yet.</p>}<button className="creative-new" onClick={()=>setProjectId('new')}><Plus size={15}/> New project</button><div className="creative-inbox"><div className="creative-inbox-title"><h3><Users size={15}/> Invitations</h3><button onClick={()=>void loadPendingInvites()} title="Refresh invitations"><RefreshCw size={13}/></button></div>{pendingInvites.length?pendingInvites.map(invite=><article key={invite.id}><b>{invite.project_title}</b><small>Invited to collaborate</small><div><button onClick={()=>respondToInvite(invite,'accepted')} disabled={inviteBusy}>Accept</button><button onClick={()=>respondToInvite(invite,'declined')} disabled={inviteBusy}>Decline</button></div></article>):<p className="muted">No pending invitations.</p>}</div></aside>
   <div className="creative-main">
    {projectId==='new'||(!selected&&projects.length===0)?<div className="creative-panel"><span className="eyebrow">START A PROJECT</span><h3>Start a new project</h3><div className="creative-kind"><button className={kind==='poetry'?'active':''} onClick={()=>{setKind('poetry');setGenre('');}}><BookOpen size={15}/> Poetry collection</button><button className={kind==='story_collection'?'active':''} onClick={()=>{setKind('story_collection');setGenre('');}}><BookOpen size={15}/> Short story collection</button><button className={kind==='story'?'active':''} onClick={()=>{setKind('story');setGenre('');}}><BookOpen size={15}/> Novel / story project</button><button className={kind==='play'?'active':''} onClick={()=>{setKind('play');setGenre('');}}><BookOpen size={15}/> Stage play</button><button className={kind==='film'?'active':''} onClick={()=>{setKind('film');setGenre('');}}><Clapperboard size={15}/> Film / screenplay</button></div><label>{isCollectionKind(kind)?'Collection name':'Project title'}<input value={title} onChange={e=>setTitle(e.target.value)} placeholder={isCollectionKind(kind)?'Name your collection':'Working title'}/></label>{!isCollectionKind(kind)&&<label>Project genre<input value={genre} onChange={e=>setGenre(e.target.value)} placeholder="Literary fiction, crime, drama…"/></label>}<label>{kind==='film'?'Logline':isCollectionKind(kind)?'Collection description':'Project description'}<textarea rows={3} value={description} onChange={e=>setDescription(e.target.value)} placeholder={kind==='film'?'When [character] faces [problem], they must [take action] before [what is at stake].':kind==='poetry'?'What brings these poems together?':kind==='story_collection'?'What connects the stories in this collection?':'Premise, logline or development notes'}/>{kind==='film'&&<small>Protagonist + goal + central conflict + stakes. This becomes the screenplay logline.</small>}</label><label>Target {kind==='poetry'?'poems':kind==='story_collection'?'short stories':kind==='play'?'acts':kind==='film'?'scenes':'chapters'}<input type="number" min="1" max="1000" value={target} onChange={e=>setTarget(e.target.value)}/></label><button className="primary" onClick={createProject} disabled={busy}><Plus size={16}/> Create project</button></div>
    :selected?<><div className="creative-project-head"><div><span className="eyebrow">{projectLabel(selected.kind).toUpperCase()+' DEVELOPMENT'}</span><h3>{selected.title}</h3><p>{selected.description}</p><small>{parts.length} {partPlural(selected.kind)} · {totalWords.toLocaleString()} words</small></div><div className="creative-export-actions"><button className="quiet" onClick={exportProject} disabled={!parts.length}><Download size={15}/> Export TXT</button><button className="quiet" onClick={exportProjectDocx} disabled={!parts.length||exportingDocx}><Download size={15}/> {exportingDocx?'Preparing Word…':'Export DOCX'}</button></div></div>
      {selected.kind==='film'&&<ScreenplayProductionWorkspace project={selected} parts={parts} userId={userId} notify={notify}/>}
      {selected.kind==='film'&&<section className="creative-panel screenplay-logline"><div className="creative-panel-top"><div><span className="eyebrow">SCREENPLAY DEVELOPMENT</span><h3>Logline</h3><p className="muted">Who is the story about, what do they want, what's in their way and what happens if they fail?</p></div><span>SCREENPLAY</span></div><textarea rows={3} value={loglineDraft} onChange={e=>setLoglineDraft(e.target.value)} placeholder="When [character] faces [problem], they must [take action] before [what is at stake]."/><button className="quiet" onClick={()=>void saveLogline()} disabled={busy||loglineDraft.trim()===(selected.description||'')}>Save logline</button><div className="screenplay-structure"><b>Screenplay workflow</b><span>Logline → Synopsis → Characters → Scene outline → Screenplay</span><small>Work out the story first. Then build it scene by scene in screenplay format.</small><button className="primary" onClick={()=>{setPartTitle('Opening Scene');setPartBody(screenplaySceneTemplate());setEditing(null);setFocusMode('new');}}><Clapperboard size={15}/> Start writing the opening scene</button></div></section>}
      {isCollectionKind(selected.kind)&&selected.owner_id===userId&&<PublishedWorkCollection projectId={selected.id} userId={userId} notify={notify}/> }
      <div className="creative-progress"><span style={{width:Math.min(100,parts.length/Math.max(1,selected.target_parts)*100)+'%'}}/></div>
      <section className="creative-panel manuscript-preflight" aria-labelledby="preflight-title">
       <div className="creative-panel-top"><div><span className="eyebrow">EDITORIAL SELF-CHECK</span><h3 id="preflight-title">Manuscript Preflight</h3><p className="muted">A quick check before you export, share with readers or submit. It won't rate your writing or change a word of it.</p></div><strong className="preflight-count">{preflight.passed}/{preflight.checks.length} clear</strong></div>
       <div className="preflight-stats"><div><b>{preflight.words.toLocaleString()}</b><span>Words</span></div><div><b>{parts.length}</b><span>Sections</span></div><div><b>{preflight.minutes} min</b><span>Estimated reading time</span></div><div><b>{Math.round(parts.length/Math.max(1,selected.target_parts)*100)}%</b><span>Section target</span></div></div>
       <div className="preflight-list">{preflight.checks.map(check=><article key={check.label} className={check.ok?'preflight-check is-clear':'preflight-check needs-review'}><span aria-hidden="true">{check.ok?'✓':'!'}</span><div><b>{check.label}</b><small>{check.detail}</small></div></article>)}</div>
       <div className="preflight-footer"><small>These are reminders, not rules. A short stanza or a long chapter may be exactly what the work needs.</small><button className="quiet" onClick={()=>downloadText(selected.title+'-preflight-checklist',[selected.title,'MANUSCRIPT PREFLIGHT','',...preflight.checks.map(check=>(check.ok?'[CLEAR] ':'[REVIEW] ')+check.label+' — '+check.detail),'','Word count: '+preflight.words,'Sections: '+parts.length,'Estimated reading time: '+preflight.minutes+' minutes','', 'Structural checklist only. No literary-quality score is implied.'].join('\n'))}><Download size={14}/> Download checklist</button></div>
      </section>
      <div className="creative-panel creative-project-boards">
       <div className="creative-panel-top"><h3><FileText size={16}/> Story bible &amp; project boards</h3><span>{assets.length} entries</span></div>
       <p className="muted">Keep continuity details beside the manuscript. These entries are visible only to project members.</p>
       <div className="creative-kind">{(['character','location','timeline','research'] as const).map(type=><button key={type} className={assetType===type?'active':''} onClick={()=>setAssetType(type)}>{type==='character'?'Characters':type==='location'?'Places':type==='timeline'?'Timeline':'Research'}</button>)}</div>
       <label>{assetType==='character'?'Character name':assetType==='location'?'Place name':assetType==='timeline'?'Event title':'Research title'}<input value={assetTitle} onChange={e=>setAssetTitle(e.target.value)} placeholder={assetType==='character'?'e.g. protagonist, antagonist…':assetType==='location'?'e.g. town, room, institution…':assetType==='timeline'?'e.g. the night everything changed…':'e.g. source, historical detail, question…'}/></label>
       <label>{assetType==='character'?'Character profile and arc':assetType==='location'?'Description, atmosphere and details':assetType==='timeline'?'What happens, when and why': 'Notes, source details and follow-up questions'}<textarea rows={5} value={assetDetails} onChange={e=>setAssetDetails(e.target.value)} placeholder="Add the details you need to keep consistent while writing."/></label>
       <label className="creative-import-label">Attach a supporting file (PDF, DOCX, TXT or image)<input key={assetInputKey} type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/jpeg,image/png,image/webp" onChange={e=>setAssetFile(e.target.files?.[0]??null)} disabled={busy||assetFileBusy}/><small>{assetFile?assetFile.name+' · '+(assetFile.size/1024/1024).toFixed(2)+' MB':'Optional · PDF, DOCX, TXT, JPG, PNG or WEBP · maximum 25 MB. Files stay in the private project workspace.'}</small></label>
       <button className="quiet" onClick={()=>void saveAsset()} disabled={busy||assetFileBusy||!assetTitle.trim()}><Plus size={14}/> Add to project board</button>
       <div className="creative-asset-list">{assets.length?assets.map(asset=><article className="creative-asset" key={asset.id}><div><small>{asset.asset_type==='character'?'CHARACTER':asset.asset_type==='location'?'PLACE':asset.asset_type==='timeline'?'TIMELINE':'RESEARCH'}</small><b>{asset.title}</b><pre>{asset.details||'No details added yet.'}</pre>{asset.attachment_path&&<button className="quiet" type="button" onClick={()=>void downloadAsset(asset)} disabled={assetFileBusy}><Download size={14}/> {asset.attachment_name||'Download attachment'}</button>}</div>{(asset.created_by===userId||selected.owner_id===userId)&&<button className="quiet" onClick={()=>void deleteAsset(asset)} title="Delete board entry"><Trash2 size={14}/></button>}</article>):<p className="muted">Keep character notes, places, timelines, research and useful files here.</p>}</div>
      </div>
      <div className="creative-panel creative-collaboration"><div className="creative-panel-top"><h3><Users size={16}/> Project collaborators</h3><span>{projectInvites.filter(x=>x.status==='accepted').length} joined · {projectInvites.filter(x=>x.status==='pending').length} pending</span></div><div className="creative-team">{projectInvites.filter(x=>x.status==='accepted').map(member=><article key={member.id}><div className="creative-avatar">{member.invitee_photo?<img src={member.invitee_photo} alt=""/>:(member.invitee_name||'W').slice(0,1).toUpperCase()}</div><div><b>{member.invitee_name||'WORDSMITH member'}</b><small>Collaborator · joined {new Date(member.created_at).toLocaleDateString()}</small></div></article>)}</div>{selected.owner_id===userId&&<><label>Find a WORDSMITH writer<input value={inviteSearch} onChange={e=>{setInviteSearch(e.target.value);setProfileMatches([]);}} placeholder="Search by display name"/></label><button className="quiet" onClick={searchProfiles} disabled={inviteSearch.trim().length<2||inviteBusy}><UserPlus size={14}/> Find writers</button>{profileMatches.map(profile=><article className="creative-match" key={profile.user_id}><div><b>{profile.name}</b><small>{profile.bio||'WORDSMITH member'}</small></div><button className="quiet" onClick={()=>inviteMember(profile)} disabled={inviteBusy||projectInvites.some(x=>x.invitee_id===profile.user_id&&['pending','accepted'].includes(x.status))}>{projectInvites.some(x=>x.invitee_id===profile.user_id&&['pending','accepted'].includes(x.status))?'Already invited':'Invite'}</button></article>)}</>}{projectInvites.filter(x=>x.status==='pending').length>0&&<div className="creative-sent-invites"><small>Pending invitations</small>{projectInvites.filter(x=>x.status==='pending').map(x=><p key={x.id}>{x.invitee_name||'Writer'} · awaiting response</p>)}</div>}</div>
      <section className="creative-panel word-target-panel"><div className="creative-panel-top"><div><span className="eyebrow">LENGTH GUIDE</span><h3>{selected.kind==='film'?'Scene length guide':selected.kind==='play'?'Act word target':selected.kind==='poetry'?'Poetry length preference':selected.kind==='story_collection'?'Short story word target':'Chapter word target'}</h3><p className="muted">A guide to help you plan, not a rule you have to follow.</p></div><span>{wordGuidance(selected.kind).label}</span></div><div className="word-target-controls"><label>Minimum words<input type="number" min="0" max="100000" value={wordMin} onChange={e=>setWordMin(e.target.value)}/></label><label>Target maximum<input type="number" min="0" max="100000" value={wordMax} onChange={e=>setWordMax(e.target.value)}/></label><small>{selected.kind==='film'?'Scene length varies. Page count and pacing matter more than word count.':selected.kind==='poetry'?'Poetry has no universal word-count requirement. Set a personal range or leave both at zero.':'Wordsmith will compare each new section with the range you set here.'}</small></div></section>
      {editing?<div className="creative-panel"><div className="creative-panel-top"><h3>Revise {partLabel(selected.kind)} {editing.sequence}</h3><div className="creative-editor-tools"><button className="quiet" onClick={()=>setFocusMode('edit')} title="Open distraction-free writing mode"><BookOpen size={14}/> Focus mode</button><button className="quiet" onClick={()=>setEditing(null)}><X size={16}/></button></div></div><label>{partLabel(selected.kind)} title<input value={editTitle} onChange={e=>setEditTitle(e.target.value)}/></label>{isCollectionKind(selected.kind)&&<label>Genre<select value={editGenre} onChange={e=>setEditGenre(e.target.value)}>{COLLECTION_GENRES[selected.kind].map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>}<label className="creative-import-label">Import manuscript (PDF, DOCX or TXT)<input type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>void importPartFile(e,'edit')} disabled={importingPart||busy}/><small>{importingPart?'Reading and formatting your manuscript…':'Stories are reflowed into clean paragraphs. Poems retain verse line breaks and stanza spacing.'}</small></label>{selected.kind==='film'?<ScreenplayEditor value={editBody} onChange={setEditBody}/>:<label>{partLabel(selected.kind)} text<textarea className="creative-manuscript" value={editBody} onChange={e=>setEditBody(e.target.value)}/></label>}<small>{words(editBody)} words · {editDraftStatus}</small><div className="creative-editor-tools"><button className="quiet" onClick={()=>setFocusMode('edit')}><BookOpen size={14}/> Open focus mode</button><button className="primary" onClick={saveEdit} disabled={busy}><Save size={15}/> Save revision</button></div></div>
      :<div className="creative-panel"><div className="creative-panel-top"><h3>Add {partLabel(selected.kind)} {nextSequence}</h3><button className="quiet" onClick={()=>setFocusMode('new')}><BookOpen size={14}/> Focus mode</button></div><label>{partLabel(selected.kind)+' title'}<input value={partTitle} onChange={e=>setPartTitle(e.target.value)} placeholder={'Title of this '+partLabel(selected.kind)}/></label>{isCollectionKind(selected.kind)&&<label>Genre for this {partLabel(selected.kind)}<select value={partGenre} onChange={e=>setPartGenre(e.target.value)}>{COLLECTION_GENRES[selected.kind].map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select><small>Every poem or story has its own genre. The collection can contain several genres.</small></label>}<label className="creative-import-label">Import manuscript (PDF, DOCX or TXT)<input type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>void importPartFile(e,'new')} disabled={importingPart||busy}/><small>{importingPart?'Reading and formatting your manuscript…':'Stories are reflowed into clean paragraphs. Poems retain verse line breaks and stanza spacing.'}</small></label>{selected.kind==='film'?<ScreenplayEditor value={partBody} onChange={setPartBody}/>:<label>{selected.kind==='poetry'?'Poem text':selected.kind==='story_collection'?'Short story text':'Manuscript text'}<textarea className="creative-manuscript" value={partBody} onChange={e=>setPartBody(e.target.value)} placeholder={selected.kind==='poetry'?'Write the complete poem. Preserve its line breaks and shape.':selected.kind==='story_collection'?'Write the complete short story. Line breaks are preserved.':selected.kind==='play'?'Write dialogue and stage directions for this act.':'Write this chapter. Line breaks are preserved.'}/></label>}<div className="creative-writing-meta"><span>{words(partBody)} words · {partBody.length.toLocaleString()} characters</span>{Number(wordMax)>0&&<span className={words(partBody)<Number(wordMin)?'word-count-low':words(partBody)>Number(wordMax)?'word-count-high':'word-count-on-target'}>{words(partBody)<Number(wordMin)?'Below guide':words(partBody)>Number(wordMax)?'Above guide':'Within guide'} · {Number(wordMin).toLocaleString()}–{Number(wordMax).toLocaleString()} words</span>}</div><div className="creative-editor-tools"><button className="quiet" onClick={()=>setFocusMode('new')}><BookOpen size={14}/> Open focus mode</button><button className="primary" onClick={addPart} disabled={busy||!partBody.trim()}><Save size={15}/> Save {partLabel(selected.kind)}</button></div></div>}
      <div className="creative-panel"><div className="creative-panel-top"><h3>{selected.kind==='poetry'?'Poem collection':selected.kind==='story_collection'?'Short story collection':partLabel(selected.kind)+' binder'}</h3><span>{parts.length} {partPlural(selected.kind)} saved</span></div>{parts.map(p=><details className="creative-part" key={p.id}><summary><span>{String(p.sequence).padStart(2,'0')}</span><b>{p.title}</b><small>{p.genre||partLabel(selected.kind)} · {words(p.body)} words</small></summary><pre>{p.body}</pre><div className="creative-part-actions"><button onClick={()=>beginEdit(p)}><Pencil size={14}/> Revise</button><button onClick={()=>downloadText(p.title,p.body)}><Download size={14}/> Export</button><button onClick={()=>deletePart(p)}><Trash2 size={14}/> Delete</button></div></details>)}{!parts.length&&<p className="muted">Your chapters, scenes or poems will show up here once you save them.</p>}</div>
      <div className="creative-panel"><div className="creative-panel-top"><h3><MessageSquare size={16}/> Project discussion</h3><span>{comments.length} notes</span></div><label>Share a project note<textarea rows={3} value={comment} onChange={e=>setComment(e.target.value)} placeholder="Discuss structure, continuity, research or next steps"/></label><button className="quiet" onClick={addComment} disabled={!comment.trim()}>Post note</button>{comments.map(c=><article className="creative-comment" key={c.id}><small>{new Date(c.created_at).toLocaleString()}</small><p>{c.body}</p></article>)}</div>
      <div className="creative-panel"><div className="creative-panel-top"><h3><History size={16}/> Revision history</h3><span>{revisions.length} snapshots</span></div>{revisions.map(r=><details className="creative-revision" key={r.id}><summary><b>{r.title}</b><small>{new Date(r.created_at).toLocaleString()}</small></summary><pre>{r.body}</pre><div className="creative-part-actions"><button onClick={()=>void restoreRevision(r)} disabled={busy}><RefreshCw size={14}/> Restore this version</button></div></details>)}{!revisions.length&&<p className="muted">When you revise a section, the earlier version is kept here.</p>}</div>
     </>:<div className="creative-panel"><span className="eyebrow">PRIVATE WRITING</span><h3>Pick a project to carry on, or start a new one.</h3><p>Your private poems, character notes and research are kept here.</p></div>}
    <div className="creative-panel"><div className="creative-panel-top"><h3><FileText size={16}/> Private writing desk</h3><span>{privateRecords.length} items</span></div><div className="creative-kind">{(['poem','note','character'] as const).map(k=><button className={privateKind===k?'active':''} key={k} onClick={()=>setPrivateKind(k)}>{k==='poem'?'Poem':k==='note'?'Research note':'Character dossier'}</button>)}</div><label>Title<input value={privateTitle} onChange={e=>setPrivateTitle(e.target.value)} placeholder="Untitled private work"/></label><label>Text / details<textarea className="creative-manuscript" value={privateBody} onChange={e=>setPrivateBody(e.target.value)} placeholder="Write a private note or keep research for later."/></label><button className="quiet" onClick={savePrivate}><Save size={15}/> Save privately</button><div className="creative-private-list">{privateRecords.map(item=><article key={item.id}><div><b>{item.title}</b><small>{item.kind} · {words(item.body)} words</small></div><button className="quiet" onClick={()=>downloadText(item.title,item.body)}><Download size={14}/></button><button className="quiet" onClick={()=>deletePrivate(item)}><Trash2 size={14}/></button></article>)}</div></div>
   </div>
  </div>
  {focusMode&&selected&&<div className="studio-focus-overlay" role="dialog" aria-modal="true" aria-label="Focus writing mode">
   <header className="studio-focus-header"><div><span className="eyebrow">WORDSMITH · FOCUSED WRITING</span><strong>{selected.title}</strong><small>{focusMode==='edit'?'Revising '+(editing?.title||'section'):'New '+partLabel(selected.kind)+' · '+nextSequence}</small></div><div className="studio-focus-controls"><label>Typeface<select value={focusFont} onChange={e=>setFocusFont(e.target.value as 'serif'|'sans'|'mono')}><option value="serif">Literary serif</option><option value="sans">Clean sans</option><option value="mono">Monospace</option></select></label><label>Text size<select value={focusSize} onChange={e=>setFocusSize(e.target.value)}><option value="16">16 px</option><option value="18">18 px</option><option value="20">20 px</option><option value="22">22 px</option><option value="24">24 px</option></select></label><button className="quiet" onClick={()=>setFocusMode(null)}><X size={16}/> Exit focus</button></div></header>
   <div className="studio-focus-paper"><input className="studio-focus-title" value={focusMode==='edit'?editTitle:partTitle} onChange={e=>focusMode==='edit'?setEditTitle(e.target.value):setPartTitle(e.target.value)} placeholder={'Title of this '+partLabel(selected.kind)}/>{selected.kind==='film'?<ScreenplayEditor autoFocus value={focusMode==='edit'?editBody:partBody} onChange={value=>focusMode==='edit'?setEditBody(value):setPartBody(value)}/>:<textarea autoFocus className="studio-focus-text" value={focusMode==='edit'?editBody:partBody} onChange={e=>focusMode==='edit'?setEditBody(e.target.value):setPartBody(e.target.value)} placeholder={selected.kind==='poetry'?'Start with a line…':'Start writing. Your draft is saved on this device as you go…'} style={{fontFamily:focusFont==='serif'?"Georgia, 'Times New Roman', serif":focusFont==='sans'?"'DM Sans', Arial, sans-serif":"'Courier New', monospace",fontSize:focusSize+'px'}}/>}</div>
   <footer className="studio-focus-footer"><span>{words(focusMode==='edit'?editBody:partBody).toLocaleString()} words · {(focusMode==='edit'?editBody:partBody).length.toLocaleString()} characters</span><span>{focusMode==='edit'?editDraftStatus:newDraftStatus}</span><button className="primary" disabled={busy||!(focusMode==='edit'?editBody:partBody).trim()} onClick={()=>void(focusMode==='edit'?saveEdit():addPart())}><Save size={15}/> {focusMode==='edit'?'Save revision':'Save '+partLabel(selected.kind)}</button></footer>
  </div>}
  {studioConfirmation&&<div className="wordsmith-confirm-backdrop" role="presentation">
   <section className="wordsmith-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="studio-confirm-title" aria-describedby="studio-confirm-description">
    <div className="wordsmith-confirm-brand"><span className="wordsmith-confirm-mark">W</span><span>WORDSMITH<small>YOUR WRITING DESK</small></span></div>
    <span className="wordsmith-confirm-kicker">PLEASE CONFIRM</span>
    <h2 id="studio-confirm-title">{studioConfirmation.title}</h2>
    <p id="studio-confirm-description">{studioConfirmation.message}</p>
    <div className="wordsmith-confirm-actions"><button type="button" className="wordsmith-confirm-cancel" onClick={()=>{studioConfirmation.onCancel?.();setStudioConfirmation(null);}} disabled={studioConfirmationBusy}>Cancel</button><button type="button" className={studioConfirmation.destructive?'wordsmith-confirm-delete':'wordsmith-confirm-primary'} onClick={()=>void runStudioConfirmation()} disabled={studioConfirmationBusy}>{studioConfirmationBusy?'Working…':studioConfirmation.confirmLabel}</button></div>
   </section>
  </div>}
 </section>;
}
