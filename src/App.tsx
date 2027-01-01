import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyRound, ArrowRight, BookOpen, Feather, Library, LogIn, PenLine, Search, Sparkles, Plus, Save, Send, Image as ImageIcon, FileText, LogOut, X, ShieldCheck, Share2, Download, UserRound, Sun, Moon, Trash2, Home, Users, Settings2, MessageCircle } from 'lucide-react';
import { supabase } from './lib/supabase';
import PushNotifications from './components/PushNotifications';
import Community from './components/Community';
import Messaging from './components/Messaging';
import { getOfflineWorks, getCatalogueSnapshot, saveCatalogueSnapshot, hasOfflineWork, removeOfflineWork, saveOfflineWork, queueReadingActivity, getPendingReadingActivity, removePendingReadingActivity } from './lib/offlineLibrary';
const CreativeStudio=lazy(()=>import('./components/CreativeStudio'));
const ForbiddenPanel=lazy(()=>import('./components/ForbiddenPanel'));
const MyLibrary=lazy(()=>import('./components/MyLibrary'));
const BetaReading=lazy(()=>import('./components/BetaReading'));
const AuthorProfile=lazy(()=>import('./components/AuthorProfile'));
const QuoteWall=lazy(()=>import('./components/QuoteWall'));
const TermsAndConditions=lazy(()=>import('./components/TermsAndConditions'));
const ReadingStreak=lazy(()=>import('./components/ReadingStreak'));

type AdminDirectoryUser = {id:string;display_name:string;email:string;account_type:'reader'|'writer';created_at:string;last_sign_in_at:string|null;email_confirmed_at:string|null;manuscripts_count:number;published_count:number;ideas_count:number};
type Work = { id:string; title:string; category:string; author:string; summary:string; body:string; cover:string; status:string; note:string; version:number; created_at:string; updated_at:string; submission_ref?:string|null; submitted_at?:string|null; reviewed_at?:string|null; review_feedback?:string; reviewer_id?:string|null; series_id?:string|null; part_number?:number|null; series_new_title?:string; series_status?:'ongoing'|'completed' };
type PublishedWork = { work_id:string; title:string; category:string; author:string; summary:string; body:string; cover:string; published_at:string; rank?:number; series_id?:string|null; part_number?:number|null; series_title?:string|null; series_status?:'ongoing'|'completed'|null };
type PublishedSeries = {id:string;title:string;description:string;status:'ongoing'|'completed';updated_at:string};
type PublishedSeriesPart = {work_id:string;title:string;part_number:number;series_status:'ongoing'|'completed'|null};
type ReaderComment = { id:string; user_id:string; name:string; body:string; created_at:string };
type ReadingAnnotation = { id:string; quote:string; note:string; shared:boolean; created_at:string };
type SubmissionEvent = { id:string; work_id:string; actor_id:string|null; event_type:string; from_status:string|null; to_status:string|null; message:string; created_at:string };
type InstallPromptEvent = Event & { prompt:()=>Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}> };

type Genre = { label:string; value:string; description:string };
const FORM_GENRES:Record<string,Genre[]> = {
 Poetry:[
  {label:'Love poetry',value:'Poetry: Love poetry',description:'Romance, longing, desire and devotion.'},
  {label:'Sadness & grief',value:'Poetry: Sadness & grief',description:'Loss, sorrow, memory and mourning.'},
  {label:'Hope & resilience',value:'Poetry: Hope & resilience',description:'Courage, healing and the will to begin again.'},
  {label:'Nature & seasons',value:'Poetry: Nature & seasons',description:'Landscapes, seasons and the living world.'},
  {label:'Faith & spirituality',value:'Poetry: Faith & spirituality',description:'Belief, doubt, prayer and the sacred.'},
  {label:'Identity & belonging',value:'Poetry: Identity & belonging',description:'Selfhood, culture, home and community.'},
  {label:'Social & political',value:'Poetry: Social & political',description:'Justice, power, protest and public life.'},
  {label:'Humour & satire',value:'Poetry: Humour & satire',description:'Wit, irony, playfulness and critique.'},
  {label:'Spoken word',value:'Poetry: Spoken word',description:'Performance poetry and oral expression.'},
  {label:'Song lyrics',value:'Poetry: Song lyrics',description:'Words written to be sung.'},
  {label:'Narrative poetry',value:'Poetry: Narrative poetry',description:'Verse that tells a story.'},
  {label:'Epic & mythic verse',value:'Poetry: Epic & mythic verse',description:'Heroic journeys, legends and grand themes.'},
  {label:'Experimental & visual',value:'Poetry: Experimental & visual',description:'Concrete, shaped and boundary-breaking verse.'},
  {label:'General poetry',value:'Poetry',description:'Poems that cross genres or have no single label.'}
 ],
 Stories:[
  {label:'Short stories',value:'Short story',description:'Short reads with whole worlds inside them.'},
  {label:'Novels',value:'Novel',description:'Novels to settle into.'},
  {label:'Novellas',value:'Stories: Novella',description:'Stories between short fiction and a novel.'},
  {label:'Flash fiction',value:'Stories: Flash fiction',description:'Very short stories with a lasting impact.'},
  {label:'Children’s stories',value:"Children's",description:'Stories written for younger readers.'},
  {label:'Romance',value:'Stories: Romance',description:'Love, relationships and emotional journeys.'},
  {label:'Mystery & crime',value:'Stories: Mystery & crime',description:'Secrets, investigations and suspense.'},
  {label:'Thriller & suspense',value:'Stories: Thriller & suspense',description:'Tension, danger and page-turning plots.'},
  {label:'Fantasy',value:'Stories: Fantasy',description:'Magic, imagined worlds and the extraordinary.'},
  {label:'Science fiction',value:'Stories: Science fiction',description:'Science, futures and speculative possibilities.'},
  {label:'Horror & gothic',value:'Stories: Horror & gothic',description:'Fear, darkness and the uncanny.'},
  {label:'Historical fiction',value:'Stories: Historical fiction',description:'Fiction shaped by past eras.'},
  {label:'Political & social fiction',value:'Stories: Political & social fiction',description:'Power, society and the human condition.'},
  {label:'Adventure',value:'Stories: Adventure',description:'Journeys, discovery and daring.'},
  {label:'Young adult fiction',value:'Stories: Young adult fiction',description:'Coming-of-age stories and fiction for young adult readers.'},
  {label:'Fables & folktales',value:'Stories: Fables & folktales',description:'Traditional tales, moral stories and folklore.'}
 ],
 Plays:[
  {label:'Stage plays',value:'Play',description:'Drama written for live performance.'},
  {label:'Radio drama',value:'Drama: Radio drama',description:'Drama created for sound and voice.'},
  {label:'Monologues',value:'Drama: Monologue',description:'A single voice on stage or screen.'},
  {label:'Comedy',value:'Drama: Comedy',description:'Comic drama and theatrical wit.'},
  {label:'Tragedy',value:'Drama: Tragedy',description:'Serious drama and human consequence.'},
  {label:'Musical theatre',value:'Drama: Musical theatre',description:'Drama combining story, music and song.'},
  {label:'Experimental theatre',value:'Drama: Experimental theatre',description:'Unconventional forms of performance.'}
 ],
 'Film & Screenplays':[
  {label:'Screenplays',value:'Screenplay',description:'Stories written for film and television.'},
  {label:'Feature film scripts',value:'Film: Feature films',description:'Full-length stories developed for cinema.'},
  {label:'Short film scripts',value:'Film: Short films',description:'Compact stories designed for the screen.'},
  {label:'Television scripts',value:'Film: Television scripts',description:'Episodic and television drama.'},
  {label:'Documentary scripts',value:'Film: Documentary scripts',description:'Structured scripts for factual storytelling.'}
 ],
 'Other forms':[
  {label:'Essays',value:'Essay',description:'Essays that tell a story, make a case or ask a question.'},
  {label:'Memoir',value:'Memoir',description:'Life, remembered and written down.'},
  {label:'Autobiography',value:'Other: Autobiography',description:'A life story written by the person who lived it.'},
  {label:'Biography',value:'Other: Biography',description:'The story of another person’s life.'},
  {label:'Literary criticism',value:'Literary criticism',description:'Interpretation and evaluation of literature.'},
  {label:'Literary analysis',value:'Other: Literary analysis',description:'Close reading, interpretation and scholarship.'},
  {label:'Travel writing',value:'Other: Travel writing',description:'Places, journeys and encounters.'},
  {label:'Speeches & addresses',value:'Other: Speeches',description:'Public speaking and crafted addresses.'},
  {label:'Myths & legends',value:'Other: Myths & legends',description:'Traditional narratives and cultural memory.'},
  {label:'Folktales & fables',value:'Other: Folktales & fables',description:'Oral tradition, folklore and moral tales.'},
  {label:'Experimental literature',value:'Experimental literature',description:'Writing that challenges familiar forms.'}
 ]
};
function isPlayScript(text:string){
 const lines=(text??'').replace(/\r\n/g,'\n').split('\n').map(line=>line.trim()).filter(Boolean);
 const speakers=lines.filter(line=>/^[A-Za-z][A-Za-z0-9._'’()-]*(?:\s+[A-Za-z][A-Za-z0-9._'’()-]*){0,2}:\s*/.test(line));
 const directions=lines.filter(line=>/^[({].*[)}]$/.test(line));
 const actScene=/\b(?:ACT|SCENE)\s+(?:ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|[IVXLCDM]+|\d+)\b/i;
 const markers=(/\bSETTING\s*:/i.test(text)?1:0)+(actScene.test(text)?1:0)+(/\bCURTAIN\b|\bBLACKOUT\b/i.test(text)?1:0);
 return speakers.length>=2 && (directions.length>=1 || markers>=1) && speakers.length+directions.length+markers>=5;
}
function renderPlayInline(line:string){return line.split(/(\*[^*]+\*|\{[^}]+\}|\([^()]+\))/g).map((part,index)=>((part.startsWith('*')&&part.endsWith('*')&&part.length>2)||(part.startsWith('(')&&part.endsWith(')'))||(part.startsWith('{')&&part.endsWith('}')))?<em key={index}>{part.slice(1,-1)}</em>:part);}
function renderPlayScript(body:string){let inDirection=false;const lines=(body??'').replace(/\r\n/g,'\n').split('\n');const firstContentIndex=lines.findIndex(line=>line.trim());return <div className="play-script-body">{lines.map((line,index)=>{const trimmed=line.trim();if(!trimmed)return <div className="play-script-spacer" key={index} aria-hidden="true">&nbsp;</div>;if(index===firstContentIndex&&/^(A\s+)?(Dramatic Poem|Verse Drama|Stage Play|One-Act Play)$/i.test(trimmed))return <p className="play-subtitle" key={index}><em>{renderPlayInline(trimmed)}</em></p>;const cue=trimmed.match(/^([A-Za-z][A-Za-z0-9._'’()-]*(?:\s+[A-Za-z][A-Za-z0-9._'’()-]*){0,2}:)(\s*)(.*)$/);if(/^(ACT|SCENE)\s+(?:ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|[IVXLCDM]+|\d+)\b|^(PROLOGUE|EPILOGUE)\b/i.test(trimmed))return <h3 className="play-scene-heading" key={index}>{trimmed}</h3>;const startsDirection=/^[({]/.test(trimmed)&&!cue;const parentheticalDirection=startsDirection||inDirection;const directionLine=parentheticalDirection||/^(SETTING|LIGHTS|SOUND|MUSIC|BLACKOUT|CURTAIN)\s*:/i.test(trimmed);if(directionLine){if(parentheticalDirection)inDirection=!/[)}]$/.test(trimmed);return <p className="play-stage-direction" key={index}><em>{renderPlayInline(trimmed)}</em></p>;}if(cue)return <p className="play-dialogue-line" key={index}><strong className="play-character">{cue[1].slice(0,-1).toUpperCase()}:</strong>{cue[2]}{renderPlayInline(cue[3])}</p>;return <p className="play-text-line" key={index}>{renderPlayInline(line)}</p>;})}</div>;}

function renderStoryText(body:string){
 const blocks=(body??'').replace(/\r\n?/g,'\n').trim().split(/\n\s*\n+/).map(block=>block.split('\n').map(line=>line.trim()).filter(Boolean).join(' ')).filter(Boolean);
 return <div className="reader-prose">{blocks.map((block,index)=>/^(?:chapter\s+[\wivxlcdm]+|part\s+[\wivxlcdm]+|prologue|epilogue)(?:\s*[:.\-–—].*)?$/i.test(block)?<h2 className="reader-chapter-heading" key={index}>{block}</h2>:<p key={index}>{block}</p>)}</div>;
}

const categoryForm=(category:string)=>{
 const c=category.toLowerCase();
 if(c==='poetry'||c.startsWith('poetry:'))return 'Poetry';
 if(['short story','novel',"children's"].includes(c)||c.startsWith('stories:'))return 'Stories';
 if(c==='screenplay'||c.startsWith('film:'))return 'Film & Screenplays';
 if(c==='play'||c.startsWith('drama:'))return 'Plays';
 return 'Other forms';
};
const blankWork = ():Partial<Work> => ({title:'',category:'Short story',author:'',summary:'',body:'',cover:'',status:'draft',note:''});
async function extractPdf(file:File):Promise<string>{
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const bytes=await file.arrayBuffer();
  const pdf=await pdfjs.getDocument({data:bytes}).promise;
  const pages:string[]=[];
  for(let i=1;i<=pdf.numPages;i++){
    const page=await pdf.getPage(i);
    const content=await page.getTextContent();
    const rows:{y:number;items:{x:number;text:string}[]}[]=[];
    for(const item of content.items as any[]){
      if(!('str' in item)||!item.str)continue;
      const x=Number(item.transform?.[4]??0);
      const y=Number(item.transform?.[5]??0);
      let row=rows.find(r=>Math.abs(r.y-y)<2.5);
      if(!row){row={y,items:[]};rows.push(row);}
      row.items.push({x,text:item.str});
    }
    rows.sort((a,b)=>b.y-a.y);
    const lines=rows.map(row=>row.items.sort((a,b)=>a.x-b.x).map(v=>v.text).join(' ').replace(/ {2,}/g,' ').trim()).filter(Boolean);
    pages.push(lines.join('\n'));
  }
  return pages.join('\n\n');
}
async function jpegFile(file:File):Promise<File>{
  if(file.type==='image/jpeg')return file;
  if(file.size>5*1024*1024)throw new Error('Choose a cover image under 5 MB.');
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,2200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Could not prepare this image.');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image conversion failed.')),'image/jpeg',0.86));
  if(blob.size>5*1024*1024)throw new Error('Please choose a smaller cover image (under 5 MB after conversion).');
  return new File([blob], 'cover.jpg',{type:'image/jpeg'});
}

function preloadPortal(target:string){
 const preload=(load:()=>Promise<unknown>)=>{void load().catch(()=>undefined);};
 if(target==='studio')preload(()=>import('./components/CreativeStudio'));
 if(target==='editorial')preload(()=>import('./components/ForbiddenPanel'));
 if(target==='account'){preload(()=>import('./components/MyLibrary'));preload(()=>import('./components/ReadingStreak'));}
 if(target==='beta')preload(()=>import('./components/BetaReading'));
 if(target==='about')preload(()=>import('./components/AuthorProfile'));
 if(target==='terms')preload(()=>import('./components/TermsAndConditions'));
 if(target==='quote-wall')preload(()=>import('./components/QuoteWall'));
}

export default function App(){
 const manuscriptRef=useRef<HTMLTextAreaElement|null>(null);
 const wrapManuscriptSelection=(marker:string)=>{const field=manuscriptRef.current;if(!field)return;const start=field.selectionStart,end=field.selectionEnd;if(start===end){setNotice('Select a word or passage first, then apply italic formatting.');return;}const current=editor?.body??'';const next=current.slice(0,start)+marker+current.slice(start,end)+marker+current.slice(end);setEditor(value=>value?({...value,body:next}):value);window.setTimeout(()=>{field.focus();field.setSelectionRange(start+1,end+1);},0);};
 const initialNavigation=useMemo(()=>{
  const hash=window.location.hash;
  if(!hash.startsWith('#portal='))return {portal:'home' as const,writeView:'hub' as const,accountView:'works' as const,communityView:'for-you' as const};
  const params=new URLSearchParams(hash.slice(1));
  const requested=params.get('portal');
  const normalizedRequested=requested==='magazine'?'read':requested==='quote-wall'?'community':requested==='library'?'account':requested==='publish'?'studio':requested==='beta'?'studio':requested;
  const validPortals=['home','read','collection','community','messages','studio','account','editorial','about','terms'] as const;
  const portal=validPortals.includes(normalizedRequested as typeof validPortals[number])?normalizedRequested as typeof validPortals[number]:'home';
  const requestedView=params.get('view');
  const legacyWriteView=requested==='beta'?'beta':requested==='publish'?'hub':requestedView;
  const validViews=['hub','studio','manuscripts','submissions','beta'] as const;
  const writeView=validViews.includes(legacyWriteView as typeof validViews[number])?legacyWriteView as typeof validViews[number]:'hub';
  return {portal,writeView,accountView:requested==='library'?'library' as const:'home' as const,communityView:requested==='quote-wall'?'quotes' as const:params.get('community')==='quotes'?'quotes' as const:'for-you' as const};
 },[]);
 const [portal,setPortal]=useState<'home'|'read'|'collection'|'community'|'messages'|'quote-wall'|'studio'|'magazine'|'library'|'account'|'editorial'|'beta'|'publish'|'about'|'terms'>(initialNavigation.portal);

 const [writeView,setWriteView]=useState<'hub'|'studio'|'manuscripts'|'submissions'|'beta'>(initialNavigation.writeView);
 const [communityView,setCommunityView]=useState<'for-you'|'quotes'>(initialNavigation.communityView);
 const navigationInitialized=useRef(false);
 const restoringNavigation=useRef(false);
 useEffect(()=>{
  const navigation={portal,writeView,communityView};
  const navigationUrl=new URL(window.location.href);
  if(navigationUrl.pathname.startsWith('/work/')||navigationUrl.hash.startsWith('#read/'))return;
  if(portal==='home'&&writeView==='hub'&&communityView==='for-you')navigationUrl.hash='';
  else navigationUrl.hash='portal='+encodeURIComponent(portal)+'&view='+encodeURIComponent(writeView)+'&community='+encodeURIComponent(communityView);
  const nextState={...window.history.state,wordsmithNavigation:navigation};
  if(!navigationInitialized.current){
   window.history.replaceState(nextState,'',navigationUrl.toString());
   navigationInitialized.current=true;
   return;
  }
  if(restoringNavigation.current){
   window.history.replaceState(nextState,'',navigationUrl.toString());
   restoringNavigation.current=false;
  }else if(window.location.href!==navigationUrl.toString()){
   window.history.pushState(nextState,'',navigationUrl.toString());
  }
 },[portal,writeView,communityView]);
 useEffect(()=>{
  const restoreNavigation=(event:PopStateEvent)=>{
   const navigation=event.state?.wordsmithNavigation;
   if(navigation){
    restoringNavigation.current=true;
    const legacyPortal=navigation.portal as typeof portal;
    const restoredPortal=legacyPortal==='magazine'?'read':legacyPortal==='quote-wall'?'community':legacyPortal==='library'?'account':legacyPortal==='publish'||legacyPortal==='beta'?'studio':legacyPortal;
    setPortal(restoredPortal as typeof portal);
    setWriteView(navigation.writeView??(legacyPortal==='beta'?'beta':'hub'));
    setCommunityView(legacyPortal==='quote-wall'||navigation.communityView==='quotes'?'quotes':'for-you');
    if(legacyPortal==='library')setTab('library');
    return;
   }
   const hash=window.location.hash;
   if(hash.startsWith('#portal=')){
    const params=new URLSearchParams(hash.slice(1));
    const requested=params.get('portal');
    const normalizedRequested=requested==='magazine'?'read':requested==='quote-wall'?'community':requested==='library'?'account':requested==='publish'?'studio':requested==='beta'?'studio':requested;
    const validPortals=['home','read','collection','community','messages','studio','account','editorial','about','terms'];
    setPortal(validPortals.includes(normalizedRequested??'')?normalizedRequested as typeof portal:'home');
    const view=params.get('view');
    setWriteView(requested==='beta'?'beta':view==='studio'||view==='manuscripts'||view==='submissions'||view==='beta'?view:'hub');
    setCommunityView(requested==='quote-wall'||params.get('community')==='quotes'?'quotes':'for-you');
    if(requested==='library')setTab('library');
   }else{
    restoringNavigation.current=true;
    setPortal('home');
    setWriteView('hub');
   }
  };
  window.addEventListener('popstate',restoreNavigation);
  return()=>window.removeEventListener('popstate',restoreNavigation);
 },[]);
 useEffect(()=>{if(new URLSearchParams(window.location.search).has('beta'))setPortal('beta');},[]);
 useEffect(()=>{window.scrollTo(0,0);},[portal,writeView]);

 const [works,setWorks]=useState<PublishedWork[]>([]);
const [query,setQuery]=useState('');const [searchResults,setSearchResults]=useState<PublishedWork[]|null>(null);const [searching,setSearching]=useState(false);const [activeShelf,setActiveShelf]=useState('All');const [activeGenre,setActiveGenre]=useState('All');const [catalogueSort,setCatalogueSort]=useState<'relevance'|'newest'|'title'|'author'>('newest');const [loading,setLoading]=useState(true);const catalogueHasContentRef=useRef(false);const [catalogueError,setCatalogueError]=useState('');const catalogueRequestRef=useRef(0);const catalogueLoadingRef=useRef(false);
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [ageConfirmed,setAgeConfirmed]=useState(false);const [fullName,setFullName]=useState('');const [accountType,setAccountType]=useState<'reader'|'writer'>('writer');const [authMode,setAuthMode]=useState<'welcome'|'signup'|'signin'>('welcome');const [newPassword,setNewPassword]=useState('');const [confirmPassword,setConfirmPassword]=useState('');const [recoveryMode,setRecoveryMode]=useState(false);const [notice,setNotice]=useState('');const [installHelpOpen,setInstallHelpOpen]=useState(false);const [installInviteOpen,setInstallInviteOpen]=useState(false);const [isInstalled,setIsInstalled]=useState(()=>typeof window!=='undefined'&&(window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator & {standalone?:boolean}).standalone===true));const [user,setUser]=useState<string|null>(null);const [uid,setUid]=useState<string|null>(null);
const [unreadReadCount,setUnreadReadCount]=useState(0);const [unreadMessageCount,setUnreadMessageCount]=useState(0);const [isOwner,setIsOwner]=useState(false);const [isOnline,setIsOnline]=useState(()=>typeof navigator==='undefined'?true:navigator.onLine);const [onlineMemberIds,setOnlineMemberIds]=useState<string[]>([]);
 useEffect(()=>{if(uid&&new URLSearchParams(window.location.search).has('beta'))setPortal('beta');},[uid]);
 const [theme,setTheme]=useState<'dark'|'light'>(()=>{try{const saved=localStorage.getItem('wordsmith-theme');const version=localStorage.getItem('wordsmith-theme-choice-version');if(version==='2')return saved==='light'?'light':'dark';localStorage.setItem('wordsmith-theme-choice-version','2');return 'dark';}catch{return 'dark';}});
 useEffect(()=>{const online=()=>setIsOnline(true);const offline=()=>setIsOnline(false);window.addEventListener('online',online);window.addEventListener('offline',offline);return()=>{window.removeEventListener('online',online);window.removeEventListener('offline',offline);};},[]);
 useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(''),2000);return()=>window.clearTimeout(timer);},[notice]);
 useEffect(()=>{const media=window.matchMedia('(display-mode: standalone)');const update=()=>{const installed=media.matches||(navigator as Navigator & {standalone?:boolean}).standalone===true;setIsInstalled(installed);if(installed)setInstallInviteOpen(false);};media.addEventListener?.('change',update);window.addEventListener('appinstalled',update);return()=>{media.removeEventListener?.('change',update);window.removeEventListener('appinstalled',update);};},[]);
 useEffect(()=>{if(!uid||isInstalled)return;let dismissed=false;try{dismissed=sessionStorage.getItem('wordsmith-install-invite-dismissed:'+uid)==='1';}catch{/* The invitation still works when session storage is unavailable. */}if(dismissed)return;const timer=window.setTimeout(()=>setInstallInviteOpen(true),1100);return()=>window.clearTimeout(timer);},[uid,isInstalled]);
 const dismissInstallInvite=()=>{if(uid){try{sessionStorage.setItem('wordsmith-install-invite-dismissed:'+uid,'1');}catch{/* Closing the prompt must not depend on storage. */}}setInstallInviteOpen(false);};
 useEffect(()=>{if(!supabase||!uid||!isOnline){setOnlineMemberIds([]);return;}const channel=supabase.channel('wordsmith-presence',{config:{presence:{key:uid}}}).on('presence',{event:'sync'},()=>setOnlineMemberIds(Object.keys(channel.presenceState()))).subscribe(async status=>{if(status==='SUBSCRIBED')await channel.track({user_id:uid,online_at:new Date().toISOString()});});return()=>{void channel.untrack();void supabase?.removeChannel(channel);};},[uid,isOnline]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#111411':'#f5f1e8');try{localStorage.setItem('wordsmith-theme',theme);}catch{/* Theme still works for this session when storage is unavailable. */}},[theme]);
 const [selected,setSelected]=useState<PublishedWork|null>(null);
 const refreshUnreadReadCount=useCallback(async()=>{
  if(!uid||!supabase){setUnreadReadCount(0);return;}
  const [published,seen]=await Promise.all([
   supabase.from('published_works').select('work_id'),
   supabase.from('reading_progress').select('work_id').eq('user_id',uid)
  ]);
  if(published.error||seen.error)return;
  const seenIds=new Set((seen.data??[]).map(row=>row.work_id));
  setUnreadReadCount((published.data??[]).filter(row=>!seenIds.has(row.work_id)).length);
 },[uid]);
 useEffect(()=>{
  void refreshUnreadReadCount();
  if(!uid||!supabase)return;
  const refreshRead=()=>void refreshUnreadReadCount();
  window.addEventListener('wordsmith-reading-progress-updated',refreshRead);
  window.addEventListener('focus',refreshRead);
  document.addEventListener('visibilitychange',refreshRead);
  const channel=supabase.channel('wordsmith-main-portal-badges-'+uid)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'published_works'},refreshRead)
   .subscribe();
  return()=>{window.removeEventListener('wordsmith-reading-progress-updated',refreshRead);window.removeEventListener('focus',refreshRead);document.removeEventListener('visibilitychange',refreshRead);void supabase?.removeChannel(channel);};
 },[uid,portal,refreshUnreadReadCount]);
 const markWorkSeen=useCallback((workId:string)=>{
  if(!uid||!supabase)return;
  void supabase.from('reading_progress').upsert({user_id:uid,work_id:workId,progress_percent:0,updated_at:new Date().toISOString()},{onConflict:'user_id,work_id',ignoreDuplicates:true}).then(({error})=>{
   if(!error)window.dispatchEvent(new Event('wordsmith-reading-progress-updated'));
  });
 },[uid]);
 useEffect(()=>{if(selected?.work_id)markWorkSeen(selected.work_id);},[selected?.work_id,markWorkSeen]);
const [selectedAuthor,setSelectedAuthor]=useState('');const [comments,setComments]=useState<ReaderComment[]>([]);const [annotations,setAnnotations]=useState<ReadingAnnotation[]>([]);const [annotationQuote,setAnnotationQuote]=useState('');const [annotationNote,setAnnotationNote]=useState('');const [readerTheme,setReaderTheme]=useState<'light'|'dark'|'sepia'>('light');const [readerFontSize,setReaderFontSize]=useState(18);const [readerControlsOpen,setReaderControlsOpen]=useState(false);const [readerProgress,setReaderProgress]=useState(0);const [isBookmarked,setIsBookmarked]=useState(false);const [offlineSaved,setOfflineSaved]=useState(false);const [offlineSaving,setOfflineSaving]=useState(false);const [offlineMessage,setOfflineMessage]=useState('');const [installPrompt,setInstallPrompt]=useState<InstallPromptEvent|null>(null);const authRequestRef=useRef(false);const [pendingPortal,setPendingPortal]=useState<'studio'|'community'|'library'|'editorial'|null>(null);const readerContainer=useRef<HTMLDivElement|null>(null);const progressTimer=useRef<ReturnType<typeof setTimeout>|null>(null);const readerProgressRef=useRef(0);const readerTouchedRef=useRef(false);const lastReaderInteractionRef=useRef(Date.now());const [commentDraft,setCommentDraft]=useState('');const [commentsLoading,setCommentsLoading]=useState(false);const [mine,setMine]=useState<Work[]>([]);const [mySeries,setMySeries]=useState<PublishedSeries[]>([]);const [seriesParts,setSeriesParts]=useState<PublishedSeriesPart[]>([]);const [submissionEvents,setSubmissionEvents]=useState<SubmissionEvent[]>([]);const [submissionEventsError,setSubmissionEventsError]=useState('');const [adminWorks,setAdminWorks]=useState<Work[]>([]);const [adminUsers,setAdminUsers]=useState<AdminDirectoryUser[]>([]);const [adminUsersLoading,setAdminUsersLoading]=useState(false);const [adminUsersError,setAdminUsersError]=useState('');const [adminUsersSearch,setAdminUsersSearch]=useState('');const [adminUsersType,setAdminUsersType]=useState<'all'|'writer'|'reader'>('all');const [adminUsersPage,setAdminUsersPage]=useState(0);const [adminUsersHasMore,setAdminUsersHasMore]=useState(false);
 const [editor,setEditor]=useState<Partial<Work>|null>(null);const [editorId,setEditorId]=useState<string|null>(null);const [deleteConfirmation,setDeleteConfirmation]=useState<Work|null>(null);const [busy,setBusy]=useState(false);const [exporting,setExporting]=useState(false);const [exportingDocx,setExportingDocx]=useState(false);const [coverFile,setCoverFile]=useState<File|null>(null);const [pdfFile,setPdfFile]=useState<File|null>(null);
 const [profileName,setProfileName]=useState('');const [profileBio,setProfileBio]=useState('');const [profileInterests,setProfileInterests]=useState('');const [profilePhoto,setProfilePhoto]=useState('');const [profilePhotoFile,setProfilePhotoFile]=useState<File|null>(null);const [showName,setShowName]=useState(true);const [profileVersion,setProfileVersion]=useState(0);const [ideaTitle,setIdeaTitle]=useState('');const [ideaBody,setIdeaBody]=useState('');
 const [tab,setTab]=useState<'home'|'works'|'manuscripts'|'ideas'|'security'|'admin'|'directory'|'studio'|'community'|'forbidden'|'library'>(initialNavigation.accountView);const [reviewNote,setReviewNote]=useState<Record<string,string>>({});
 const [submissionFilter,setSubmissionFilter]=useState<'all'|'draft'|'submitted'|'returned'|'approved'|'declined'|'published'>('all');const [submissionSearch,setSubmissionSearch]=useState('');
 const submissionCounts=useMemo(()=>({all:mine.length,submissions:mine.filter(w=>w.status!=='draft').length,draft:mine.filter(w=>w.status==='draft').length,submitted:mine.filter(w=>w.status==='submitted').length,returned:mine.filter(w=>w.status==='returned').length,approved:mine.filter(w=>w.status==='approved').length,declined:mine.filter(w=>w.status==='declined').length,published:mine.filter(w=>w.status==='published').length}),[mine]);
 const visibleManuscripts=useMemo(()=>mine.filter(work=>(portal!=='studio'||writeView!=='submissions'||work.status!=='draft')&&(submissionFilter==='all'||work.status===submissionFilter)&&(!submissionSearch.trim()||[work.title,work.category,work.submission_ref??''].some(value=>value.toLocaleLowerCase().includes(submissionSearch.trim().toLocaleLowerCase())))),[mine,submissionFilter,submissionSearch,portal,writeView]);
 const submissionLabel=(status:string)=>status==='submitted'?'In editorial review':status==='returned'?'Revision requested':status==='approved'?'Approved for publication':status==='declined'?'Declined':status==='published'?'Published':status==='draft'?'Private draft':status;
 const loadCatalogue=useCallback(async()=>{
  const requestId=++catalogueRequestRef.current;
  catalogueLoadingRef.current=true;
  if(!catalogueHasContentRef.current)setLoading(true);
  let cachedWorks:PublishedWork[]=[];
  let offline:PublishedWork[]=[];
  try{
   // Cache reads and offline exits are inside this try/finally so the loading lock
   // is always released, including when a device reconnects after starting offline.
   const [offlineResult,snapshotResult]=await Promise.all([getOfflineWorks().catch(()=>[]),getCatalogueSnapshot().catch(()=>null)]);
   offline=offlineResult as PublishedWork[];
   const cached=snapshotResult?.works as PublishedWork[]|undefined;
   cachedWorks=[...(cached??[]),...offline.filter(work=>!(cached??[]).some(item=>item.work_id===work.work_id))];
   if(requestId!==catalogueRequestRef.current)return;
   if(cachedWorks.length){catalogueHasContentRef.current=true;setWorks(cachedWorks);setLoading(false);}
   if(!navigator.onLine){
    setCatalogueError(cachedWorks.length?'Offline mode: your saved catalogue is available on this device.':'You are offline. The catalogue will load when a connection is available.');
    return;
   }
   if(!supabase)throw new Error('The library connection is not configured in this deployment.');
   const transient=(error:unknown)=>{
    const message=error instanceof Error?error.message:String(error??'');
    const status=typeof error==='object'&&error!==null&&'status' in error?Number((error as {status?:unknown}).status):0;
    return error instanceof TypeError||[408,425,429,500,502,503,504,520,521,522,523,524].includes(status)||/failed to fetch|network|timeout|temporar|connection/i.test(message);
   };
   let lastError:unknown=null;
   for(let attempt=0;attempt<4;attempt++){
    try{
     // First request the complete catalogue shape. If a non-transient schema/cache
     // mismatch affects optional series metadata, retry with the stable core columns.
     let result=await supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at,series_id,part_number,series_title,series_status').order('published_at',{ascending:false}).limit(60);
     if(result.error&&!transient(result.error)){
      console.warn('WORDSMITH full catalogue query failed; retrying core catalogue fields',result.error);
      const fallback=await supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at').order('published_at',{ascending:false}).limit(60);
      if(!fallback.error)result={data:(fallback.data??[]).map(row=>({...row,series_id:null,part_number:null,series_title:null,series_status:null})),error:null,count:fallback.count,status:fallback.status,statusText:fallback.statusText};
      else throw new Error('Full catalogue query failed: '+result.error.message+'; core catalogue fallback failed: '+fallback.error.message);
     }
     if(result.error)throw result.error;
     if(requestId!==catalogueRequestRef.current)return;
     const live=(result.data??[]) as PublishedWork[];
     if(!Array.isArray(live))throw new Error('The catalogue service returned an unexpected response format.');
     if(!live.length){
      setCatalogueError('The catalogue service returned no published works. WORDSMITH has not confirmed that the library is empty, so existing saved works have been preserved while the next refresh is scheduled.');
      if(cachedWorks.length)setWorks(cachedWorks);
      return;
     }
     const liveIds=new Set(live.map(w=>w.work_id));
     catalogueHasContentRef.current=true;
     setWorks([...live,...offline.filter(w=>!liveIds.has(w.work_id))]);
     void saveCatalogueSnapshot(live).catch(cacheError=>console.warn('WORDSMITH catalogue snapshot could not be saved',cacheError));
     setCatalogueError('');
     setNotice(current=>current.startsWith('Catalogue error:')||current.startsWith('The catalogue is unavailable')?'':current);
     return;
    }catch(error){
     lastError=error;
     if(attempt<3&&transient(error)){
      await new Promise(resolve=>window.setTimeout(resolve,500*Math.pow(2,attempt)));
      continue;
     }
     throw error;
    }
   }
   throw lastError??new Error('The library could not be reached.');
  }catch(error){
   if(requestId!==catalogueRequestRef.current)return;
   console.warn('WORDSMITH catalogue request failed',error);
   const detail=error instanceof Error?error.message:(typeof error==='object'&&error!==null&&'message' in error?String((error as {message:unknown}).message):String(error??'Unknown catalogue error'));
   setCatalogueError('The live library could not be refreshed. '+(cachedWorks.length?'Your last saved catalogue is still available while the connection recovers.':'A saved catalogue is not available on this device yet. The library has not been marked empty.')+' Diagnostic: '+detail);
   if(cachedWorks.length)catalogueHasContentRef.current=true;
   setWorks(current=>current.length?current:cachedWorks);
  }finally{
   if(requestId===catalogueRequestRef.current){catalogueLoadingRef.current=false;setLoading(false);}
  }
 },[]);
 useEffect(()=>{
  if(!catalogueError)return;
  let active=true;
  let timer:number;
  let delay=15000;
  const schedule=()=>{timer=window.setTimeout(async()=>{if(active&&navigator.onLine&&!document.hidden&&!catalogueLoadingRef.current)await loadCatalogue();if(active){delay=Math.min(delay*2,120000);schedule();}},delay);};
  schedule();
  const onOnline=()=>{if(active&&!catalogueLoadingRef.current)void loadCatalogue();};
  const onVisible=()=>{if(active&&!document.hidden&&!catalogueLoadingRef.current)void loadCatalogue();};
  window.addEventListener('online',onOnline);document.addEventListener('visibilitychange',onVisible);
  return()=>{active=false;window.clearTimeout(timer);window.removeEventListener('online',onOnline);document.removeEventListener('visibilitychange',onVisible);};
 },[catalogueError,loadCatalogue]);
 useEffect(()=>{
  const syncReaderFromLocation=async()=>{
   const pathMatch=window.location.pathname.match(/^\/work\/([a-f0-9-]{36})\/?$/i);
   const hashMatch=window.location.hash.match(/^#read\/([^/?#]+)/);
   const workId=pathMatch?.[1]??(hashMatch?decodeURIComponent(hashMatch[1]):null);
   if(!workId)return;
   const local=works.find(item=>item.work_id===workId);
   if(local){setSelected(current=>current?.work_id===workId?current:local);return;}
   const client=supabase;if(!client)return;
   const {data,error}=await client.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at,series_id,part_number,series_title,series_status').eq('work_id',workId).maybeSingle();
   if(data)setSelected(data as PublishedWork);
   else if(error)setNotice('This shared work could not be opened: '+error.message);
  };
  void syncReaderFromLocation();
  window.addEventListener('hashchange',syncReaderFromLocation);
  window.addEventListener('popstate',syncReaderFromLocation);
  return()=>{window.removeEventListener('hashchange',syncReaderFromLocation);window.removeEventListener('popstate',syncReaderFromLocation);};
},[works]);
 useEffect(()=>{
  const term=query.trim();
  if(term.length<2){setSearchResults(null);setSearching(false);setCatalogueSort('newest');return;}
  const client=supabase;
  setSearchResults(null);
  if(!client){setSearchResults(null);setSearching(false);return;}
  let live=true;
  setCatalogueSort('relevance');
  setSearching(true);
  const timer=window.setTimeout(async()=>{
   try{
    const {data,error}=await client.rpc('search_published_works',{p_query:term,p_limit:100});
    if(!live)return;
    if(error){setSearchResults(null);setNotice('Full-text search is unavailable; searching the loaded shelf instead.');}
    else setSearchResults((data??[]) as PublishedWork[]);
   }catch{if(live)setSearchResults(null);}
   finally{if(live)setSearching(false);}
  },350);
  return()=>{live=false;window.clearTimeout(timer);};
 },[query]);
 const loadDashboard=useCallback(async()=>{
  if(!supabase||!uid)return;
  const [mineRes,ownerRes,profileRes,seriesRes]=await Promise.all([
   supabase.from('works').select('*').eq('writer_id',uid).order('updated_at',{ascending:false}),
   supabase.rpc('am_i_owner'),
   supabase.from('profiles').select('name,bio,interests,photo,show_name').eq('user_id',uid).maybeSingle(),
   supabase.from('published_series').select('id,title,description,status,updated_at').eq('writer_id',uid).order('updated_at',{ascending:false})
  ]);
  const myWorks=(mineRes.data??[]) as Work[];
  setMine(myWorks);
  if(seriesRes.error){setMySeries([]);setNotice('Your serial publishing list could not be loaded: '+seriesRes.error.message);}
  else setMySeries((seriesRes.data??[]) as PublishedSeries[]);
  const workIds=myWorks.map(work=>work.id);
  if(workIds.length){
   setSubmissionEventsError('');
   const {data,error}=await supabase.from('submission_events').select('id,work_id,actor_id,event_type,from_status,to_status,message,created_at').in('work_id',workIds).order('created_at',{ascending:false}).limit(200);
   if(error){setSubmissionEvents([]);setSubmissionEventsError('Submission history is temporarily unavailable. Refresh your records to try again.');setNotice('Submission history could not be loaded: '+error.message);}
   else setSubmissionEvents((data??[]) as SubmissionEvent[]);
  }else{setSubmissionEvents([]);setSubmissionEventsError('');}
  const owner=ownerRes.data===true;
  setIsOwner(owner);
  setProfileName(profileRes.data?.name??'');
  setProfileBio(profileRes.data?.bio??'');
  setProfileInterests(profileRes.data?.interests??'');
  setProfilePhoto(profileRes.data?.photo??'');
  setShowName(profileRes.data?.show_name??true);
  if(owner){
   const {data}=await supabase.from('works').select('*').in('status',['submitted','returned','approved']).order('updated_at',{ascending:false});
   setAdminWorks((data??[]) as Work[]);
  }else setAdminWorks([]);
 },[uid]);
 const loadAdminUsers=useCallback(async(page=1,append=false)=>{
  if(!supabase||!isOwner){setAdminUsersError('Owner access is required to view registered accounts.');return;}
  setAdminUsersLoading(true);setAdminUsersError('');
  try{
   const {data,error}=await supabase.functions.invoke('admin-user-directory',{body:{page,perPage:50}});
   if(error)throw error;
   if(!data||!Array.isArray(data.users))throw new Error('The account directory returned an invalid response.');
   setAdminUsers(current=>append?[...current,...data.users]:data.users);
   setAdminUsersPage(page);setAdminUsersHasMore(data.hasMore===true);
  }catch(error){setAdminUsersError(error instanceof Error?error.message:'The account directory could not be loaded.');}
  finally{setAdminUsersLoading(false);}
 },[isOwner]);
 const exportAdminUsers=()=>{
  if(!adminUsers.length)return;
  const columns=['Name','Email','Account type','Joined','Email verified','Last sign in','Manuscripts','Published works','Ideas'];
  const cell=(value:unknown)=>{const raw=String(value??'');const safe=/^\s*[=+\-@]/.test(raw)?"'"+raw:raw;return '"'+safe.replace(/"/g,'""')+'"';};
  const rows=adminUsers.map(person=>[person.display_name,person.email,person.account_type,person.created_at,person.email_confirmed_at?'Yes':'No',person.last_sign_in_at??'',person.manuscripts_count,person.published_count,person.ideas_count]);
  const csv=[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='wordsmith-registered-accounts.csv';document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
 };

 useEffect(()=>{void loadCatalogue();if(!supabase)return;let alive=true;let authEventSeen=false;const {data:listener}=supabase.auth.onAuthStateChange((event,session)=>{authEventSeen=true;if(!alive)return;if(event==='PASSWORD_RECOVERY')setRecoveryMode(true);setUser(session?.user.email??null);setEmail(session?.user.email??'');setUid(session?.user.id??null);setAccountType(session?.user.user_metadata?.account_type==='reader'?'reader':'writer');setFullName(session?.user.user_metadata?.display_name??'');});void supabase.auth.getSession().then(({data,error})=>{if(!alive||authEventSeen)return;if(error){setNotice('Your saved session could not be restored. Please sign in again.');return;}setUser(data.session?.user.email??null);setEmail(data.session?.user.email??'');setUid(data.session?.user.id??null);setAccountType(data.session?.user.user_metadata?.account_type==='reader'?'reader':'writer');setFullName(data.session?.user.user_metadata?.display_name??'');}).catch(()=>{if(alive&&!authEventSeen)setNotice('Could not check your saved sign-in session. Check your connection and sign in again.');});return()=>{alive=false;listener.subscription.unsubscribe();};},[loadCatalogue]);
 useEffect(()=>{if(uid)void loadDashboard();else{setMine([]);setSubmissionEvents([]);setIsOwner(false);setAdminWorks([]);setAdminUsers([]);setAdminUsersPage(0);setAdminUsersHasMore(false);}},[uid,loadDashboard]);
 // A signed-in email can be available briefly before the session user id is hydrated.
 // The studio route must never disappear just because that second state is still resolving.
 useEffect(()=>{
  if(portal!=='studio'||writeView!=='studio'||uid||!user||!supabase)return;
  const authClient=supabase;
  let active=true;
  const recoverStudioSession=async()=>{
   try{
    const {data,error}=await authClient.auth.getSession();
    if(!active)return;
    if(error)throw error;
    const sessionUser=data.session?.user;
    if(sessionUser){
     setUid(sessionUser.id);
     setUser(sessionUser.email??null);
     setAccountType(sessionUser.user_metadata?.account_type==='reader'?'reader':'writer');
     setFullName(sessionUser.user_metadata?.display_name??'');
    }else{
     setNotice('Your sign-in session could not be restored. Please sign in again to open the Writing Studio.');
     setPortal('account');
     setWriteView('hub');
    }
   }catch(error){
    if(active)setNotice(error instanceof Error?'Writing Studio session check failed: '+error.message:'Writing Studio session check failed. Please sign in again.');
   }
  };
  void recoverStudioSession();
  return()=>{active=false;};
 },[portal,writeView,uid,user]);
 useEffect(()=>{if(!uid||!pendingPortal)return;setPortal(pendingPortal);setTab(pendingPortal==='studio'?'studio':pendingPortal==='community'?'community':pendingPortal==='editorial'?'admin':'works');setPendingPortal(null);},[uid,pendingPortal]);
 const persistReaderProgress=useCallback(()=>{const client=supabase;const reader=selected;if(!client||!uid||!reader||!readerTouchedRef.current)return;if(progressTimer.current)clearTimeout(progressTimer.current);readerTouchedRef.current=false;const pct=readerProgressRef.current;void client.from('reading_progress').upsert({user_id:uid,work_id:reader.work_id,progress_percent:pct,updated_at:new Date().toISOString()},{onConflict:'user_id,work_id'}).then(({error})=>{if(error)readerTouchedRef.current=true;else window.dispatchEvent(new Event('wordsmith-reading-progress-updated'));},()=>{readerTouchedRef.current=true;});},[selected,uid]);
 const syncPendingReadingActivity=useCallback(async()=>{if(!supabase||!uid||!navigator.onLine)return;const pending=await getPendingReadingActivity(uid).catch(()=>[]);for(const event of pending){const {error}=await supabase.from('reading_activity_events').upsert(event,{onConflict:'id',ignoreDuplicates:true});if(error)break;await removePendingReadingActivity([event.id]).catch(()=>{});}window.dispatchEvent(new Event('wordsmith-reading-activity-updated'));},[uid]);
 useEffect(()=>{void syncPendingReadingActivity();const onOnline=()=>void syncPendingReadingActivity();window.addEventListener('online',onOnline);return()=>window.removeEventListener('online',onOnline);},[syncPendingReadingActivity]);
 useEffect(()=>{if(!selected||!uid)return;let seconds=0;let flushing=false;const flush=async()=>{if(seconds<1||flushing)return;const batch=seconds;seconds=0;flushing=true;try{await queueReadingActivity(uid,selected.work_id,batch);if(navigator.onLine)await syncPendingReadingActivity();}catch(error){seconds=Math.min(300,seconds+batch);console.warn('WORDSMITH reading activity is waiting for local storage',error);}finally{flushing=false;}};lastReaderInteractionRef.current=Date.now();const timer=window.setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-lastReaderInteractionRef.current<5*60*1000){seconds+=15;if(seconds>=30)void flush();}},15000);const onVisibility=()=>{if(document.visibilityState==='hidden')void flush();else lastReaderInteractionRef.current=Date.now();};window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',onVisibility);return()=>{window.clearInterval(timer);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',onVisibility);void flush();};},[selected?.work_id,uid,syncPendingReadingActivity]);
 const shareWork=async()=>{
  if(!selected)return;
  const url=window.location.origin+'/work/'+selected.work_id;
  const serialNote=selected.series_id?(selected.series_status==='completed'?'Part '+selected.part_number+' of the completed series “'+selected.series_title+'”.':'Part '+selected.part_number+' of the ongoing series “'+selected.series_title+'”. More is to come.') : '';
  const shareData={title:selected.title,text:'Read '+selected.title+' by '+selected.author+' on WORDSMITH. '+serialNote,url};
  if(navigator.share){
   try{await navigator.share(shareData);return;}
   catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;}
  }
  try{await navigator.clipboard.writeText(url);setNotice('Reading link copied. Share it with another reader.');}
  catch{setNotice('Share link: '+url);}
 };
 const openWork=(work:PublishedWork)=>{lastReaderInteractionRef.current=Date.now();setSelected(work);window.history.pushState({...window.history.state,reader:true},'',`/work/${work.work_id}`);};
 const openSeriesPart=async(workId:string)=>{if(!supabase)return;const {data,error}=await supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at,series_id,part_number,series_title,series_status').eq('work_id',workId).maybeSingle();if(error||!data){setNotice('That instalment could not be opened.');return;}setSelected(data as PublishedWork);window.history.pushState({...window.history.state,reader:true},'',`/work/${workId}`);};
 const openAuthorWork=(work:PublishedWork)=>{setSelectedAuthor('');openWork(work);};
 const openAuthorSignIn=()=>{setSelectedAuthor('');setSelected(null);navigatePortal('account');setNotice('Sign in to follow writers and build your reading community.');};
 const closeReader=()=>{persistReaderProgress();if((window.location.pathname.startsWith('/work/')||window.location.hash.startsWith('#read/'))&&window.history.state?.reader){window.history.back();return;}if(window.location.pathname.startsWith('/work/')||window.location.hash.startsWith('#read/'))window.history.replaceState({},'',window.location.origin+window.location.search);setSelected(null);};
 useEffect(()=>{document.title=selected?selected.title+' by '+selected.author+' | WORDSMITH':'WORDSMITH | The Literary House';},[selected]);
 useEffect(()=>{if(!selected?.series_id||!supabase){setSeriesParts([]);return;}let active=true;supabase.from('published_works').select('work_id,title,part_number,series_status').eq('series_id',selected.series_id).order('part_number',{ascending:true}).then(({data,error})=>{if(!active)return;if(error){setSeriesParts([]);setNotice('The series contents could not be loaded: '+error.message);}else setSeriesParts((data??[]) as PublishedSeriesPart[]);});return()=>{active=false;};},[selected?.series_id]);
 useEffect(()=>{const onPop=()=>{persistReaderProgress();setSelected(null);};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop);},[persistReaderProgress]);
 useEffect(()=>{if(!selected||!uid||!supabase){setIsBookmarked(false);setReaderProgress(0);readerProgressRef.current=0;readerTouchedRef.current=false;return;}let alive=true;readerProgressRef.current=0;readerTouchedRef.current=false;Promise.all([supabase.from('marks').select('work_id').eq('user_id',uid).eq('work_id',selected.work_id).eq('kind','save').maybeSingle(),supabase.from('reading_progress').select('progress_percent').eq('user_id',uid).eq('work_id',selected.work_id).maybeSingle()]).then(([markRes,progressRes])=>{if(!alive)return;setIsBookmarked(Boolean(markRes.data));const pct=Number(progressRes.data?.progress_percent??0);setReaderProgress(pct);readerProgressRef.current=pct;readerTouchedRef.current=false;if(pct>0)window.setTimeout(()=>{const el=readerContainer.current;if(el){const max=el.scrollHeight-el.clientHeight;el.scrollTop=max*pct/100;}},180);});return()=>{alive=false;persistReaderProgress();};},[selected,uid,persistReaderProgress]);
 useEffect(()=>{
  setOfflineSaved(false);setOfflineMessage('');
  if(!selected)return;
  let live=true;
  hasOfflineWork(selected.work_id).then(value=>{if(live)setOfflineSaved(value);}).catch(()=>{if(live)setOfflineSaved(false);});
  return()=>{live=false;};
 },[selected]);
 useEffect(()=>{
  const onInstall=(event:Event)=>{event.preventDefault();setInstallPrompt(event as InstallPromptEvent);};
  window.addEventListener('beforeinstallprompt',onInstall);
  return()=>window.removeEventListener('beforeinstallprompt',onInstall);
 },[]);
 const toggleOfflineSave=async()=>{
  if(!selected)return;
  setOfflineSaving(true);setOfflineMessage('');
  try{
   if(offlineSaved){await removeOfflineWork(selected.work_id);setOfflineSaved(false);setOfflineMessage('Offline copy removed from this device.');}
   else{await saveOfflineWork(selected);setOfflineSaved(true);setOfflineMessage('Saved on this device. This manuscript will be available when you are offline.');}
  }catch(error){setOfflineMessage(error instanceof Error?error.message:'Offline storage could not be updated.');}
  finally{setOfflineSaving(false);}
 };
 const installApp=async()=>{
  if(!installPrompt){setInstallHelpOpen(true);return;}
  try{const prompt=installPrompt;await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted'){setIsInstalled(true);setInstallInviteOpen(false);}}
  catch{setInstallHelpOpen(true);}
  finally{setInstallPrompt(null);}
 };
 const handleReaderScroll=(event:React.UIEvent<HTMLDivElement>)=>{lastReaderInteractionRef.current=Date.now();const el=event.currentTarget;const max=el.scrollHeight-el.clientHeight;const pct=max>0?Math.min(100,Math.round(el.scrollTop/max*10000)/100):0;setReaderProgress(pct);readerProgressRef.current=pct;readerTouchedRef.current=true;if(progressTimer.current)clearTimeout(progressTimer.current);progressTimer.current=setTimeout(persistReaderProgress,900);};
 const toggleBookmark=async()=>{if(!supabase||!uid){setNotice('Sign in to save this work to your library.');return;}if(isBookmarked){const {error}=await supabase.from('marks').delete().eq('user_id',uid).eq('work_id',selected?.work_id).eq('kind','save');if(error)setNotice('Bookmark could not be removed: '+error.message);else setIsBookmarked(false);}else{const {error}=await supabase.from('marks').insert({user_id:uid,work_id:selected?.work_id,kind:'save'});if(error)setNotice('Bookmark could not be saved: '+error.message);else setIsBookmarked(true);}};
 useEffect(()=>{
  if(!selected||!uid||!supabase){setAnnotations([]);return;}
  let live=true;
  (async()=>{
   const {data,error}=await supabase.from('reading_annotations').select('id,quote,shared,created_at').eq('user_id',uid).eq('work_id',selected.work_id).order('created_at',{ascending:false}).limit(100);
   if(!live)return;
   if(error){setNotice('Reading notes could not load: '+error.message);return;}
   const rows=(data??[]) as Omit<ReadingAnnotation,'note'>[];
   const ids=rows.map(row=>row.id);
   const notes=ids.length?await supabase.from('reading_annotation_notes').select('annotation_id,note').eq('user_id',uid).in('annotation_id',ids):{data:[],error:null};
   if(!live)return;
   if(notes.error){setNotice('Private notes could not load: '+notes.error.message);return;}
   const noteMap=new Map<string,string>(((notes.data??[]) as {annotation_id:string;note:string}[]).map(item=>[item.annotation_id,item.note] as [string,string]));
   setAnnotations(rows.map(row=>({...row,note:noteMap.get(row.id)||''})));
  })();
  return()=>{live=false;};
 },[selected,uid]);
 const captureSelection=()=>{const quote=window.getSelection()?.toString().trim()??'';if(!quote){setNotice('Select a passage in the manuscript first.');return;}setAnnotationQuote(quote);setAnnotationNote('');};
 const saveAnnotation=async()=>{
  if(!supabase||!uid||!selected)return;
  if(!annotationQuote.trim())return setNotice('Select a passage before saving a highlight.');
  const {data,error}=await supabase.from('reading_annotations').insert({user_id:uid,work_id:selected.work_id,quote:annotationQuote.trim(),shared:false}).select('id,quote,shared,created_at').single();
  if(error){setNotice('Highlight could not be saved: '+error.message);return;}
  const note=annotationNote.trim();
  if(note){
   const {error:noteError}=await supabase.from('reading_annotation_notes').insert({annotation_id:data.id,user_id:uid,note});
   if(noteError){await supabase.from('reading_annotations').delete().eq('id',data.id).eq('user_id',uid);setNotice('The private note could not be saved, so the highlight was not kept: '+noteError.message);return;}
  }
  setAnnotations(old=>[{...(data as Omit<ReadingAnnotation,'note'>),note},...old]);setAnnotationQuote('');setAnnotationNote('');setNotice('Passage saved to your private reading notes.');
 };
 const toggleAnnotationShare=async(annotation:ReadingAnnotation)=>{
  if(!supabase||!uid)return;
  const {error}=await supabase.from('reading_annotations').update({shared:!annotation.shared}).eq('id',annotation.id).eq('user_id',uid);
  if(error)setNotice('Quote sharing could not be updated: '+error.message);
  else setAnnotations(old=>old.map(item=>item.id===annotation.id?{...item,shared:!annotation.shared}:item));
 };
 const deleteAnnotation=async(id:string)=>{if(!supabase||!uid)return;const {error}=await supabase.from('reading_annotations').delete().eq('id',id).eq('user_id',uid);if(error)setNotice('Could not remove this note: '+error.message);else setAnnotations(old=>old.filter(a=>a.id!==id));};
 const loadComments=useCallback(async(workId:string)=>{
  if(!supabase){setComments([]);return;}
  setCommentsLoading(true);
  const {data,error}=await supabase.from('comments').select('id,user_id,name,body,created_at').eq('work_id',workId).eq('hidden',false).order('created_at',{ascending:false}).limit(30);
  if(error)setNotice('Comments could not be loaded: '+error.message);
  else{
   const rows=(data??[]) as ReaderComment[];
   const ids=[...new Set(rows.map(row=>row.user_id))];
   const profiles=ids.length?await supabase.from('profiles').select('user_id,name,show_name').in('user_id',ids):{data:[],error:null};
   const profileMap=new Map<string,{name:string;show_name:boolean}>(((profiles.data??[]) as {user_id:string;name:string;show_name:boolean}[]).map(profile=>[profile.user_id,{name:profile.name,show_name:profile.show_name}] as [string,{name:string;show_name:boolean}]));
   setComments(rows.map(row=>{const profile=profileMap.get(row.user_id);return {...row,name:profile?.show_name===false?'Reader':profile?.name||'Reader'};}));
  }
  setCommentsLoading(false);
 },[]);
 useEffect(()=>{if(selected){setCommentDraft('');void loadComments(selected.work_id);}else setComments([]);},[selected,loadComments]);
 const addComment=async()=>{if(!supabase||!uid||!selected)return;const body=commentDraft.trim();if(body.length<2||body.length>1500){setNotice('A comment must be between 2 and 1,500 characters.');return;}setBusy(true);const name=showName?(profileName.trim()||'Reader'):'Reader';const {error}=await supabase.from('comments').insert({work_id:selected.work_id,name,body});if(error)setNotice('Your comment could not be posted: '+error.message);else{setCommentDraft('');setNotice('Your comment has been posted.');await loadComments(selected.work_id);}setBusy(false);};
 const shelfMatches=(category:string,shelf:string)=>shelf==='All'||categoryForm(category)===shelf;
 const filtered=useMemo(()=>{const source=searchResults??works;const rows=source.filter(w=>shelfMatches(w.category,activeShelf)&&(activeGenre==='All'||w.category===activeGenre)&&(searchResults!==null||[w.title,w.author,w.category,w.summary].join(' ').toLowerCase().includes(query.toLowerCase())));return rows.sort((a,b)=>catalogueSort==='relevance'?(Number(b.rank??0)-Number(a.rank??0)||new Date(b.published_at).getTime()-new Date(a.published_at).getTime()):catalogueSort==='title'?a.title.localeCompare(b.title):catalogueSort==='author'?a.author.localeCompare(b.author)||a.title.localeCompare(b.title):new Date(b.published_at).getTime()-new Date(a.published_at).getTime());},[works,searchResults,query,activeShelf,activeGenre,catalogueSort]);
 const shelfCounts=useMemo(()=>({Poetry:works.filter(w=>shelfMatches(w.category,'Poetry')).length,Stories:works.filter(w=>shelfMatches(w.category,'Stories')).length,Plays:works.filter(w=>shelfMatches(w.category,'Plays')).length,'Film & Screenplays':works.filter(w=>shelfMatches(w.category,'Film & Screenplays')).length,'Other forms':works.filter(w=>shelfMatches(w.category,'Other forms')).length}),[works]);
 const signIn=async()=>{if(!supabase){setNotice('WORDSMITH is not connected to its sign-in service. Please try again later.');return;}const cleanEmail=email.trim().toLowerCase();if(!cleanEmail||!password){setNotice('Enter both your email address and password.');return;}if(authRequestRef.current)return;authRequestRef.current=true;setBusy(true);setNotice('Signing in…');try{const {data,error}=await supabase.auth.signInWithPassword({email:cleanEmail,password});if(error){const message=error.message.toLowerCase();setNotice(message.includes('invalid login credentials')?'That email and password do not match. Check them and try again.':message.includes('email not confirmed')?'Your email address still needs confirmation. Open the confirmation link sent to your inbox.':message.includes('too many requests')?'Too many sign-in attempts. Wait a little before trying again.':message.includes('fetch')||message.includes('network')?'The sign-in service could not be reached. Check your connection and try again.':'Sign-in failed: '+error.message);}else{setUser(data.user?.email??cleanEmail);setUid(data.user?.id??null);setNotice('You are signed in.');}}catch(error){setNotice(error instanceof Error?'Sign-in could not complete: '+error.message:'Sign-in could not complete. Check your connection and try again.');}finally{authRequestRef.current=false;setBusy(false);}};
 const resetPassword=async(targetEmail=email)=>{if(!supabase){setNotice('WORDSMITH is not connected to its sign-in service.');return;}const cleanEmail=targetEmail.trim().toLowerCase();if(!cleanEmail){setNotice('Enter your email address first.');return;}if(authRequestRef.current)return;authRequestRef.current=true;setBusy(true);setNotice('Requesting a secure password-reset link…');try{const {error}=await supabase.auth.resetPasswordForEmail(cleanEmail,{redirectTo:window.location.origin});setNotice(error?'Password reset could not be requested: '+error.message:'If an account exists for that email, a password-reset link will be sent. Open it on this device to choose a new password.');}catch(error){setNotice(error instanceof Error?'Password reset could not complete: '+error.message:'Password reset could not complete. Check your connection.');}finally{authRequestRef.current=false;setBusy(false);}};
 const updatePassword=async()=>{if(!supabase)return;if(newPassword.length<8){setNotice('Use at least 8 characters for your new password.');return;}if(newPassword!==confirmPassword){setNotice('The passwords do not match.');return;}setBusy(true);const {error}=await supabase.auth.updateUser({password:newPassword});setNotice(error?'Password update failed: '+error.message:'Your password has been updated.');setBusy(false);if(!error){setRecoveryMode(false);setNewPassword('');setConfirmPassword('');}};
 const register=async()=>{if(!supabase){setNotice('WORDSMITH is not connected to its sign-in service.');return;}if(!ageConfirmed){setNotice('Confirm that you are 18 or older before creating an account.');return;}const cleanName=fullName.trim();if(cleanName.length<2){setNotice('Enter your name so readers know who has joined WORDSMITH.');return;}const cleanEmail=email.trim().toLowerCase();if(!cleanEmail||!cleanEmail.includes('@')){setNotice('Enter a valid email address.');return;}if(password.length<8){setNotice('Use a password with at least 8 characters.');return;}if(authRequestRef.current)return;authRequestRef.current=true;setBusy(true);setNotice('Creating your account…');try{const {data,error}=await supabase.auth.signUp({email:cleanEmail,password,options:{data:{display_name:cleanName,account_type:accountType,age_confirmation:'18_plus',age_confirmed_at:new Date().toISOString()},emailRedirectTo:window.location.origin}});if(error){setNotice('Account creation failed: '+error.message);}else if(data.session&&data.user){const {error:profileError}=await supabase.from('profiles').upsert({user_id:data.user.id,name:cleanName,bio:'',interests:'',photo:'',show_name:true},{onConflict:'user_id',ignoreDuplicates:true});if(profileError)throw profileError;setUser(data.user.email??cleanEmail);setUid(data.user.id);setProfileName(cleanName);setNotice(accountType==='writer'?'Your Writer account is ready. Welcome to WORDSMITH.':'Your Reader account is ready. Welcome to WORDSMITH.');}else{setNotice('Your account has been created. Check your email for the confirmation link. Your Reader or Writer choice and name will be saved with your account.');setAuthMode('signin');}}catch(error){setNotice(error instanceof Error?'Account creation could not complete: '+error.message:'Account creation could not complete.');}finally{authRequestRef.current=false;setBusy(false);}};
 const becomeWriter=async()=>{if(!supabase||!uid)return;setBusy(true);try{const {error}=await supabase.auth.updateUser({data:{account_type:'writer'}});if(error)throw error;setAccountType('writer');setNotice('Your account is now a Writer account. The Writing Studio is available in your navigation.');}catch(error){setNotice(error instanceof Error?error.message:'Your account could not be upgraded.');}finally{setBusy(false);}};
 const openNew=()=>{setEditor({...blankWork(),author:profileName||'Writer',series_id:null,part_number:1,series_new_title:'',series_status:'ongoing'});setEditorId(null);setCoverFile(null);setPdfFile(null);setNotice('');};
 const openNewForSection=()=>{const category=activeGenre!=='All'?activeGenre:activeShelf==='Poetry'?'Poetry':activeShelf==='Stories'?'Short story':activeShelf==='Plays'?'Play':activeShelf==='Film & Screenplays'?'Screenplay':'Essay';setEditor({...blankWork(),author:profileName||'Writer',category});setEditorId(null);setCoverFile(null);setPdfFile(null);setNotice('');};
 const navigatePortal=(destination:'home'|'read'|'community'|'messages'|'quote-wall'|'studio'|'magazine'|'library'|'account'|'editorial'|'beta'|'publish'|'about'|'terms')=>{
  const target=destination==='magazine'?'read':destination==='quote-wall'?'community':destination==='library'?'account':destination==='publish'||destination==='beta'?'studio':destination;
  if(destination==='community')setCommunityView('for-you');
  if(destination==='quote-wall')setCommunityView('quotes');
  if(destination==='home'){setActiveShelf('All');setActiveGenre('All');setTab('works');}
  if(destination==='read'){setActiveShelf('All');setActiveGenre('All');}
  if(destination==='studio'||destination==='publish'){setTab('studio');setWriteView('hub');}
  if(destination==='beta')setWriteView('beta');
  if(destination==='community')setTab('community');
  if(destination==='library')setTab('library');
  if(destination==='account')setTab('home');
  if(destination==='editorial')setTab(isOwner?'home':'works');
  if(!user&&(target==='studio'||target==='editorial')&&destination!=='beta')setPendingPortal(target);
  setPortal(target);
 };
 const openEdit=(w:Work)=>{setEditor({...w,series_new_title:'',series_status:mySeries.find(series=>series.id===w.series_id)?.status??'ongoing'});setEditorId(w.id);setCoverFile(null);setPdfFile(null);setNotice(w.status==='published'?'You are editing the live published edition. Saving changes updates the public library immediately; the previous text is retained in revision history.':'');};
 const uploadCover=async()=>{if(!supabase||!uid||!coverFile)return editor?.cover??'';const file=await jpegFile(coverFile);const path=uid+'/'+crypto.randomUUID()+'.jpg';const {error}=await supabase.storage.from('images').upload(path,file,{contentType:'image/jpeg',upsert:false});if(error)throw error;return supabase.storage.from('images').getPublicUrl(path).data.publicUrl;};
 const importPdf=async(event:React.ChangeEvent<HTMLInputElement>)=>{
  const file=event.target.files?.[0];if(!file)return;
  if(file.type!=='application/pdf'||file.size>25*1024*1024){setNotice('Choose a PDF under 25 MB.');event.target.value='';return;}
  setBusy(true);setNotice('Reading the PDF and identifying its literary form…');
  try{const extracted=await extractPdf(file);if(!extracted.trim())throw new Error('No selectable text was found. Scanned PDFs need OCR before WORDSMITH can recognise their structure.');const detectedPlay=isPlayScript(extracted);setPdfFile(null);setEditor(current=>({...current,body:extracted,category:detectedPlay?'Play':(current?.category??'Short story')}));setNotice(detectedPlay?'WORDSMITH recognised this as a stage play from its character cues and stage directions. Plays · Stage plays is selected. Your text has not been rewritten.':'PDF text imported. WORDSMITH could not confidently identify a play structure, so your selected literary form has been left unchanged.');}
  catch(error){setNotice(error instanceof Error?error.message:'PDF import failed.');}
  finally{setBusy(false);event.target.value='';}
 };
 const importDocx=async(event:React.ChangeEvent<HTMLInputElement>)=>{
  const file=event.target.files?.[0];if(!file)return;
  if(!file.name.toLowerCase().endsWith('.docx')||file.size>20*1024*1024){setNotice('Choose a DOCX file under 20 MB.');event.target.value='';return;}
  setBusy(true);setNotice('Reading the Word document…');
  try{
   const mammoth=await import('mammoth');const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
   if(!result.value.trim())throw new Error('No readable text was found in this Word document.');
   const importedText=result.value.replace(/\r\n/g,'\n').trimEnd();const detectedPlay=isPlayScript(importedText);
   setPdfFile(null);setEditor(current=>({...current,body:importedText,category:detectedPlay?'Play':(current?.category??'Short story')}));
   setNotice(detectedPlay?'WORDSMITH recognised a stage-play structure from its character cues and stage directions. It has selected Plays · Stage plays. Your wording is unchanged.':'Word text imported. Paragraph text is preserved; review formatting before saving.');
  }catch(error){setNotice(error instanceof Error?'DOCX import failed: '+error.message:'DOCX import failed.');}
  finally{setBusy(false);event.target.value='';}
 };
 const exportDocx=async()=>{
  if(!editor||!editor.body?.trim()||exportingDocx)return;
  setExportingDocx(true);
  try{
   const {AlignmentType,Document,Packer,Paragraph,TextRun}=await import('docx');
   const title=editor.title?.trim()||'Untitled manuscript';
   const author=editor.author?.trim()||'WORDSMITH contributor';
   const lines=(editor.body??'').replace(/\r\n/g,'\n').split('\n');
   const bodyParagraphs=lines.map(line=>{const stageDirection=/^\s*\([^)]{3,}\)\s*$/.test(line.trim());const parts=line.split(/(\*[^*]+\*)/g);const children=parts.map(part=>{const marked=part.startsWith('*')&&part.endsWith('*')&&part.length>2;return new TextRun({text:marked?part.slice(1,-1):(part||' '),font:'Times New Roman',size:24,italics:stageDirection||marked});});return new Paragraph({children,spacing:{line:360,after:0},keepLines:true});});
   const doc=new Document({
    creator:'WORDSMITH',
    title,
    subject:editor.category??'Literary manuscript',
    description:'Manuscript exported from WORDSMITH.',
    sections:[{properties:{page:{margin:{top:1440,right:1440,bottom:1440,left:1440}}},children:[
     new Paragraph({children:[new TextRun({text:title,font:'Georgia',bold:true,size:32})],alignment:AlignmentType.CENTER,spacing:{after:240}}),
     new Paragraph({children:[new TextRun({text:author,font:'Times New Roman',size:22})],alignment:AlignmentType.CENTER,spacing:{after:120}}),
     new Paragraph({children:[new TextRun({text:editor.category??'',font:'Times New Roman',italics:true,size:18})],alignment:AlignmentType.CENTER,spacing:{after:360}}),
     ...bodyParagraphs
    ]}]
   });
   const blob=await Packer.toBlob(doc);
   const url=URL.createObjectURL(blob);
   const link=document.createElement('a');
   link.href=url;
   link.download=(title.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'wordsmith-manuscript')+'.docx';
   document.body.appendChild(link);link.click();link.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),10000);
   setNotice('Word document exported. Your manuscript text and line breaks are included; review the document before submission.');
  }catch(error){setNotice(error instanceof Error?'DOCX export failed: '+error.message:'DOCX export failed.');}
  finally{setExportingDocx(false);}
 };
 const saveWork=async(submit=false)=>{
  if(!supabase||!uid||!editor)return; if(!editor.title?.trim()){setNotice('Add a title before saving.');return;}if(!editor.body?.trim()&&!pdfFile){setNotice('Add manuscript text or import a PDF.');return;}
  setBusy(true);setNotice('Saving your manuscript…');
  try{let body=editor.body??'';
   if(pdfFile){if(pdfFile.type!=='application/pdf'||pdfFile.size>25*1024*1024)throw new Error('Choose a PDF under 25 MB.');const parsed=await extractPdf(pdfFile);if(!parsed.trim())throw new Error('No selectable text was found in this PDF. Scanned pages need OCR; paste the text into the editor for now.');body=parsed;}
   const cover=await uploadCover();const isPublishedEdit=editor.status==='published';
   let seriesId=editor.series_id||null;
   const newSeriesTitle=(editor.series_new_title??'').trim();
   if(newSeriesTitle){
    const existing=mySeries.find(series=>series.title.toLocaleLowerCase()===newSeriesTitle.toLocaleLowerCase());
    if(existing)seriesId=existing.id;
    else{
     const {data:created,error:createError}=await supabase.from('published_series').insert({writer_id:uid,title:newSeriesTitle,description:(editor.summary??'').trim(),status:editor.series_status??'ongoing'}).select('id,title,description,status,updated_at').single();
     if(createError)throw createError;
     seriesId=created.id;setMySeries(current=>[created as PublishedSeries,...current]);
    }
   }
   let partNumber:number|null=null;
   if(seriesId){
    partNumber=Number(editor.part_number??1);
    if(!Number.isInteger(partNumber)||partNumber<1)throw new Error('Enter a whole-number instalment number, starting at 1.');
    const {data:updatedSeries,error:seriesError}=await supabase.from('published_series').update({status:editor.series_status??'ongoing',updated_at:new Date().toISOString()}).eq('id',seriesId).eq('writer_id',uid).select('id,title,description,status,updated_at').maybeSingle();
    if(seriesError)throw seriesError;
    if(!updatedSeries)throw new Error('The selected series is not available to this account.');
    setMySeries(current=>[updatedSeries as PublishedSeries,...current.filter(series=>series.id!==seriesId)]);
   }
   const payload={title:editor.title.trim(),category:editor.category??'Short story',author:(editor.author??'').trim()||'Writer',summary:editor.summary??'',body,cover:cover||editor.cover||'',status:isPublishedEdit?'published':submit?'submitted':(editor.status==='submitted'?'submitted':'draft'),note:editor.note??'',series_id:seriesId,part_number:partNumber};
   if(editorId){
    const {data:updated,error}=await supabase.from('works').update({...payload,updated_at:new Date().toISOString()}).eq('id',editorId).select('id,status,version').maybeSingle();
    if(error)throw error;
    if(!updated)throw new Error('No manuscript was updated. Sign in to the account that owns this work, then refresh My manuscripts and try again.');
    if(isPublishedEdit){
     const {data:edition,error:editionError}=await supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,series_id,part_number').eq('work_id',editorId).maybeSingle();
     if(editionError)throw editionError;
     const synced=Boolean(edition&&edition.title===payload.title&&edition.category===payload.category&&edition.author===payload.author&&edition.summary===payload.summary&&edition.body===payload.body&&edition.cover===payload.cover&&edition.series_id===payload.series_id&&edition.part_number===payload.part_number);
     if(!synced)throw new Error('Your manuscript was saved, but the public edition could not be confirmed as updated. The site has not reported this edit as complete. Contact editorial support before retrying.');
    }
   }else{
    const {error}=await supabase.from('works').insert({...payload,writer_id:uid});
    if(error)throw error;
   }
   setNotice(isPublishedEdit?'Published work updated. Your changes are now live in the public library.':submit?'Submitted for editorial review.':'Draft saved successfully.');setEditor(null);await loadDashboard();await loadCatalogue();
  }catch(e){setNotice(e instanceof Error?e.message:'Something went wrong while saving.');}finally{setBusy(false);}
 };
 const submitIdea=async()=>{if(!supabase||!uid)return;if(!ideaTitle.trim()||!ideaBody.trim()){setNotice('Add both an idea title and description.');return;}setBusy(true);const {error}=await supabase.from('ideas').insert({user_id:uid,title:ideaTitle.trim(),body:ideaBody.trim()});setNotice(error?error.message:'Your idea has been submitted. Thank you.');if(!error){setIdeaTitle('');setIdeaBody('');}setBusy(false);};
 const review=async(w:Work,status:'returned'|'approved'|'declined')=>{if(!supabase)return;if(w.status==='published'){setNotice('Published works cannot be changed by editorial review.');return;}setBusy(true);const {error}=await supabase.from('works').update({status,review_feedback:reviewNote[w.id]??w.review_feedback??w.note??''}).eq('id',w.id);setNotice(error?error.message:'Editorial status updated.');if(!error)await loadDashboard();setBusy(false);};
 const publish=async(w:Work)=>{if(!supabase)return;if(w.status!=='approved'){setNotice('Only an approved manuscript can be published.');return;}setBusy(true);const {error}=await supabase.rpc('publish_work',{p_id:w.id,p_version:w.version});if(error){setNotice('Publication failed: '+error.message);}else{await loadDashboard();await loadCatalogue();const {data:current,error:statusError}=await supabase.from('works').select('status').eq('id',w.id).maybeSingle();if(statusError||current?.status!=='published'){setNotice('The catalogue operation returned, but the manuscript is not yet marked Published. Please refresh and retry; no success status has been assumed.');}else{setNotice('Published. Your work is now in the public library.');}}setBusy(false);};
 const deleteManuscript=(work:Work)=>{
  if(!supabase||!uid||busy)return;
  setDeleteConfirmation(work);
 };
 const confirmDeleteManuscript=async()=>{
  const work=deleteConfirmation;
  if(!work||!supabase||!uid||busy)return;
  const isPublished=work.status==='published';
  setDeleteConfirmation(null);
  setBusy(true);setNotice(isPublished?'Removing the published edition and linked reader records…':'Deleting manuscript and linked review records…');
  const {data,error}=await supabase.from('works').delete().eq('id',work.id).eq('writer_id',uid).select('id').maybeSingle();
  if(error){setNotice('The work could not be deleted: '+error.message);setBusy(false);return;}
  if(!data){setNotice('Nothing was deleted. This work may no longer belong to this account. Refresh your records and try again.');setBusy(false);return;}
  setMine(current=>current.filter(item=>item.id!==work.id));
  setSubmissionEvents(current=>current.filter(event=>event.work_id!==work.id));
  setAdminWorks(current=>current.filter(item=>item.id!==work.id));
  if(editorId===work.id){setEditor(null);setEditorId(null);}
  setNotice(isPublished?'Published work deleted. It has been removed from the public library, and linked reader records were cleared.':'Manuscript deleted. Its submission history, revisions and linked Beta Reading records were also removed.');
  await loadDashboard();
  await loadCatalogue();
  setBusy(false);
 };
 const downloadSubmissionPassport=(work:Work)=>{
  const events=submissionEvents.filter(event=>event.work_id===work.id).slice().sort((a,b)=>new Date(a.created_at).getTime()-new Date(b.created_at).getTime());
  const lines=['WORDSMITH · SUBMISSION PASSPORT','',work.title,work.category,'Current status: '+submissionLabel(work.status),'Tracking reference: '+(work.submission_ref||'Not assigned'),'Created: '+new Date(work.created_at).toLocaleString(),'Last updated: '+new Date(work.updated_at).toLocaleString(),work.submitted_at?'Submitted: '+new Date(work.submitted_at).toLocaleString():'','', 'EDITORIAL FEEDBACK',work.review_feedback||work.note||'No editorial feedback recorded.','','SUBMISSION HISTORY',...events.map(event=>[new Date(event.created_at).toLocaleString(),event.event_type,event.from_status&&event.to_status?event.from_status+' → '+event.to_status:event.to_status||'',event.message||''].filter(Boolean).join(' · ')), '', 'This passport is a record of information currently stored in your WORDSMITH account.'];
  const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=(work.title.replace(/[^a-z0-9-_]+/gi,'-').replace(/^-|-$/g,'')||'manuscript')+'-submission-passport.txt';document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const exportMyData=async()=>{
  if(!supabase||!uid||exporting)return;
  setExporting(true);
  const warnings:string[]=[];
  const fetchRows=async(name:string,query:any)=>{
   try{const result=await query;if(result.error){warnings.push(name+': '+result.error.message);return [];}return result.data??[];}
   catch(error){warnings.push(name+': '+(error instanceof Error?error.message:'unavailable'));return [];}
  };
  try{
   const [authResult,profileResult]=await Promise.all([
    supabase.auth.getUser(),
    supabase.from('profiles').select('*').eq('user_id',uid).maybeSingle()
   ]);
   if(authResult.error)warnings.push('account email: '+authResult.error.message);
   if(profileResult.error)warnings.push('profile: '+profileResult.error.message);
   const [works,published,ideas,marks,progress,annotations,notes,readerComments,communityPosts,communityComments,reactions,following,followers,saves,projects,members,invitesSent,invitesReceived,parts,projectComments,revisions,campaigns,personas,promotionalPosts,promotionActivity]=await Promise.all([
    fetchRows('manuscripts',supabase.from('works').select('*').eq('writer_id',uid)),
    fetchRows('published works',supabase.from('published_works').select('*').eq('writer_id',uid)),
    fetchRows('ideas',supabase.from('ideas').select('*').eq('user_id',uid)),
    fetchRows('bookmarks',supabase.from('marks').select('*').eq('user_id',uid)),
    fetchRows('reading progress',supabase.from('reading_progress').select('*').eq('user_id',uid)),
    fetchRows('reading highlights',supabase.from('reading_annotations').select('*').eq('user_id',uid)),
    fetchRows('private reading notes',supabase.from('reading_annotation_notes').select('*').eq('user_id',uid)),
    fetchRows('reader comments',supabase.from('comments').select('*').eq('user_id',uid)),
    fetchRows('community posts',supabase.from('community_posts').select('*').eq('author_id',uid)),
    fetchRows('community replies',supabase.from('community_comments').select('*').eq('author_id',uid)),
    fetchRows('community reactions',supabase.from('community_reactions').select('*').eq('user_id',uid)),
    fetchRows('following',supabase.from('community_follows').select('*').eq('follower_id',uid)),
    fetchRows('followers',supabase.from('community_follows').select('*').eq('followed_id',uid)),
    fetchRows('saved community posts',supabase.from('community_saves').select('*').eq('user_id',uid)),
    fetchRows('owned writing projects',supabase.from('studio_projects').select('*').eq('owner_id',uid)),
    fetchRows('project memberships',supabase.from('studio_project_members').select('*').eq('user_id',uid)),
    fetchRows('sent project invitations',supabase.from('studio_project_invites').select('*').eq('inviter_id',uid)),
    fetchRows('received project invitations',supabase.from('studio_project_invites').select('*').eq('invitee_id',uid)),
    fetchRows('authored project sections',supabase.from('studio_parts').select('*').eq('author_id',uid)),
    fetchRows('project comments',supabase.from('studio_project_comments').select('*').eq('author_id',uid)),
    fetchRows('revision snapshots',supabase.from('studio_part_revisions').select('*').eq('editor_id',uid)),
    fetchRows('promotional campaigns',supabase.from('promotion_campaigns').select('*').eq('created_by',uid)),
    fetchRows('promotional personas',supabase.from('promotional_personas').select('*').eq('created_by',uid)),
    fetchRows('promotional posts',supabase.from('promotion_posts').select('*').eq('created_by',uid)),
    fetchRows('promotional admin activity',supabase.from('promotion_activity').select('*').eq('actor_id',uid))
   ]);
   const workIds=(works as Work[]).map(item=>item.id);
   const submissionEvents=workIds.length?await fetchRows('submission history',supabase.from('submission_events').select('*').in('work_id',workIds)):[];
   const privateWriting=await fetchRows('private writing desk',supabase.from('studio').select('*').eq('user_id',uid));
   const projectIds=[...new Set([...(projects as {id:string}[]).map(item=>item.id),...(members as {project_id:string}[]).map(item=>item.project_id)])];
   const projectAssets=projectIds.length?await fetchRows('project boards',supabase.from('studio_project_assets').select('*').in('project_id',projectIds)):[];
   const exportData={
    format:'WORDSMITH personal data export',
    version:1,
    exported_at:new Date().toISOString(),
    account:{user_id:uid,email:authResult.data.user?.email??null},
    profile:profileResult.data??null,
    manuscripts:works,
    published_works:published,
    ideas,
    reading:{bookmarks:marks,progress,highlights:annotations,private_notes:notes,comments:readerComments},
    community:{posts:communityPosts,replies:communityComments,reactions,following,followers,saved_posts:saves},
    studio:{owned_projects:projects,memberships:members,private_writing:privateWriting,project_assets:projectAssets,sent_invitations:invitesSent,received_invitations:invitesReceived,authored_sections:parts,comments:projectComments,revision_snapshots:revisions},
    submissions:{events:submissionEvents},
    promotions:{campaigns,personas,posts:promotionalPosts,administrative_activity:promotionActivity},
    export_warnings:warnings
   };
   const blob=new Blob([JSON.stringify(exportData,null,2)],{type:'application/json;charset=utf-8'});
   const url=URL.createObjectURL(blob);
   const link=document.createElement('a');
   link.href=url;
   link.download='wordsmith-personal-data-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.appendChild(link);link.click();link.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),1500);
   setNotice(warnings.length?'Your data export was created; see export_warnings for any sections that could not be retrieved.':'Your WORDSMITH data export is ready. It includes your manuscripts, reading data, community activity and writing projects.');
  }catch(error){setNotice(error instanceof Error?'Data export failed: '+error.message:'Data export failed.');}
  finally{setExporting(false);}
 };
 const saveProfile=async()=>{
  if(!supabase||!uid)return;
  if(!profileName.trim())return setNotice('Choose a public author name before saving your profile.');
  setBusy(true);
  try{
   let photo=profilePhoto;
   if(profilePhotoFile){
    const file=await jpegFile(profilePhotoFile);
    const path=uid+'/'+crypto.randomUUID()+'.jpg';
    const {error:uploadError}=await supabase.storage.from('images').upload(path,file,{contentType:'image/jpeg',upsert:false});
    if(uploadError)throw uploadError;
    photo=supabase.storage.from('images').getPublicUrl(path).data.publicUrl;
   }
   const {error}=await supabase.from('profiles').upsert({user_id:uid,name:profileName.trim(),bio:profileBio.trim(),interests:profileInterests.trim(),photo,show_name:showName},{onConflict:'user_id'});
   if(error)throw error;
   setProfilePhoto(photo);setProfilePhotoFile(null);setProfileVersion(v=>v+1);setNotice('Public contributor profile saved.');
  }catch(error){setNotice(error instanceof Error?error.message:'Profile could not be saved.');}
  finally{setBusy(false);}
 };
 const logout=async()=>{
  if(!supabase||busy)return;
  setBusy(true);
  const {error}=await supabase.auth.signOut({scope:'local'});
  setBusy(false);
  if(error){setNotice('Sign out could not complete: '+error.message);return;}
  setEditor(null);
  setAuthMode('signin');
  setPassword('');
  setTab('works');
  setWriteView('hub');
  setPortal('account');
  setNotice('You have signed out of this device.');
 };
 return <div className={`site-shell theme-${theme}`}>
  <header className="topbar portal-topbar"><button className="brand" onClick={()=>navigatePortal('home')}><span className="brand-mark"><img src="/WORDSMITH%20App%20Icon.png" alt="WORDSMITH emblem"/></span><span>WORDSMITH<small>THE LITERARY HOUSE</small></span></button><nav className="primary-nav" aria-label="Main destinations"><button className={portal==='home'?'active':''} aria-current={portal==='home'?'page':undefined} onClick={()=>navigatePortal('home')}>Home</button><button className={portal==='read'||portal==='collection'?'active':''} aria-current={portal==='read'||portal==='collection'?'page':undefined} onClick={()=>navigatePortal('read')}>Read{unreadReadCount>0&&<i className="portal-nav-badge" aria-label={unreadReadCount+' unread works'}>{unreadReadCount>99?'99+':unreadReadCount}</i>}</button><button className={portal==='studio'?'active':''} aria-current={portal==='studio'?'page':undefined} onPointerEnter={()=>preloadPortal('studio')} onPointerDown={()=>preloadPortal('studio')} onFocus={()=>preloadPortal('studio')} onClick={()=>navigatePortal('studio')}>Write</button><button className={portal==='community'?'active':''} aria-current={portal==='community'?'page':undefined} onClick={()=>navigatePortal('community')}>Community</button><button className={portal==='messages'?'active':''} aria-current={portal==='messages'?'page':undefined} onClick={()=>navigatePortal('messages')}>Messages</button><button className={portal==='account'?'active':''} aria-current={portal==='account'?'page':undefined} onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}>Account</button></nav><div className="account"><button className="theme-toggle" type="button" onClick={()=>setTheme(value=>value==='dark'?'light':'dark')} aria-label={theme==='dark'?'Switch to light theme':'Switch to dark theme'} title="Change appearance">{theme==='dark'?<Sun size={14}/>:<Moon size={14}/>}<span>{theme==='dark'?'Light mode':'Dark mode'}</span></button>{!isInstalled&&<button className="install-app" onClick={()=>void installApp()}><Download size={13}/> Install</button>}{user?<><button className="quiet" onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}><UserRound size={14}/> My Account</button><button className="quiet" onClick={logout}><LogOut size={14}/> Sign out</button></>:<><button className="quiet visitor-link" onClick={()=>navigatePortal('home')}><BookOpen size={14}/> Browse as visitor</button><button className="login" onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}><LogIn size={16}/> Sign in</button></>}</div></header>
  {isOwner&&catalogueError&&<section className="owner-diagnostics" role="alert" aria-live="polite">
   <div><strong>Owner diagnostics · Live library connection</strong><p>{catalogueError}</p><small>Only the verified WORDSMITH owner can see this technical report.</small></div>
   <button type="button" className="quiet" onClick={()=>void loadCatalogue()} disabled={loading}>{loading?'Retrying…':'Retry connection'}</button>
  </section>}
  <nav className="mobile-bottom-nav" aria-label="Main destinations">
   <button type="button" className={portal==='home'?'active':''} aria-current={portal==='home'?'page':undefined} onClick={()=>navigatePortal('home')}><Home size={18}/><span>Home</span></button>
   <button type="button" className={portal==='read'||portal==='collection'||Boolean(selected)?'active':''} aria-current={portal==='read'||portal==='collection'||Boolean(selected)?'page':undefined} onClick={()=>navigatePortal('read')}><BookOpen size={18}/><span>Read</span>{unreadReadCount>0&&<i className="portal-nav-badge" aria-label={unreadReadCount+' unread works'}>{unreadReadCount>99?'99+':unreadReadCount}</i>}</button>
   <button type="button" className={portal==='messages'?'active':''} aria-current={portal==='messages'?'page':undefined} onClick={()=>navigatePortal('messages')}><MessageCircle size={18}/><span>Messages</span>{unreadMessageCount>0&&<i className="portal-nav-badge" aria-label={unreadMessageCount+' unread conversations'}>{unreadMessageCount>99?'99+':unreadMessageCount}</i>}</button>
   <button type="button" className={portal==='community'?'active':''} aria-current={portal==='community'?'page':undefined} onClick={()=>navigatePortal('community')}><Users size={18}/><span>Community</span></button>
   <button type="button" className={portal==='studio'?'active':''} aria-current={portal==='studio'?'page':undefined} onPointerEnter={()=>preloadPortal('studio')} onPointerDown={()=>preloadPortal('studio')} onFocus={()=>preloadPortal('studio')} onClick={()=>navigatePortal('studio')}><Feather size={18}/><span>Write</span></button>
   <button type="button" className={portal==='account'?'active':''} aria-current={portal==='account'?'page':undefined} onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}><UserRound size={18}/><span>Account</span></button>
   {isOwner&&<button type="button" className={portal==='editorial'?'active':''} aria-current={portal==='editorial'?'page':undefined} onPointerEnter={()=>preloadPortal('editorial')} onPointerDown={()=>preloadPortal('editorial')} onFocus={()=>preloadPortal('editorial')} onClick={()=>navigatePortal('editorial')}><ShieldCheck size={18}/><span>Editorial</span></button>}
   <button type="button" className={portal==='beta'?'active':''} aria-current={portal==='beta'?'page':undefined} onPointerEnter={()=>preloadPortal('beta')} onPointerDown={()=>preloadPortal('beta')} onFocus={()=>preloadPortal('beta')} onClick={()=>navigatePortal('beta')}><BookOpen size={18}/><span>Beta</span></button>
  </nav>{uid&&<PushNotifications userId={uid} isInstalled={isInstalled}/>}
   <main className={`portal-main portal-${portal}`}><Messaging userId={uid} client={supabase} onSignIn={()=>navigatePortal('account')} onUnreadChange={setUnreadMessageCount} hidden={portal!=='messages'}/>{['studio','quote-wall','library','account','editorial','beta','publish','about'].includes(portal)&&(portal!=='studio'||writeView==='hub')&&<section className="portal-intro section"><div className="eyebrow">WORDSMITH · {portal==='studio'?'THE WRITING ROOM':portal==='community'?'THE COMMON ROOM':portal==='quote-wall'?'THE QUOTE WALL':portal==='library'?'YOUR PERSONAL COLLECTION':portal==='account'?'YOUR MEMBERSHIP':portal==='beta'?'THE BETA READING ROOM':portal==='publish'?'THE PUBLISHING HOUSE':portal==='about'?'OUR STORY':'ADMINISTRATION'}</div><h1>{portal==='studio'?'The Writing Studio':portal==='community'?'The Community':portal==='quote-wall'?'The Quote Wall':portal==='library'?'My Library':portal==='account'?'Your Account':portal==='beta'?'Beta Reading':portal==='publish'?'Publish with Wordsmith':portal==='about'?'A place for stories':'Admin Controls'}</h1><p>{portal==='studio'?'A private place to develop manuscripts, organise chapters and scenes, and work with trusted collaborators.':portal==='community'?'A meeting place for readers and writers to exchange ideas, questions and thoughtful responses.':portal==='quote-wall'?'A public collection of passages that readers have chosen to share from their reading. Private notes remain private.':portal==='library'?'Your reading history and saved works, gathered in one quiet place.':portal==='account'?'Manage your contributor profile, privacy and WORDSMITH account.':portal==='beta'?'A guided space for writers and volunteer readers to organise early feedback responsibly.':portal==='publish'?'Bring your finished work into the editorial process. Prepare a manuscript in the Writing Studio, submit it for consideration and follow its review status in your submissions workspace.':portal==='about'?'WORDSMITH is an independent literary house built to make room for African and global voices across poetry, fiction, drama, screenwriting and ideas.':'Manage submissions, publication decisions and owner-only platform controls.'}</p></section>}
{portal==='publish'&&<section className="destination-feature section publish-feature"><div className="destination-feature-grid"><article className="destination-feature-main"><span className="eyebrow">THE PUBLISHING HOUSE · EDITORIAL PATHWAY</span><h2>From manuscript<br/><em>to readership.</em></h2><p>WORDSMITH brings reading, writing and editorial consideration into one literary home. Your manuscript remains yours. It enters the public catalogue only after an editorial publication decision.</p><div className="destination-actions"><button className="primary" onPointerEnter={()=>preloadPortal('studio')} onPointerDown={()=>preloadPortal('studio')} onFocus={()=>preloadPortal('studio')} onClick={()=>navigatePortal('studio')}>Open the Writing Studio <ArrowRight size={16}/></button><button className="editorial-text-action" onClick={()=>{navigatePortal('studio');setWriteView('submissions');}}>View my submissions</button></div></article><aside className="destination-steps"><div><span>01</span><b>Prepare</b><p>Develop and organise your manuscript in your private workspace.</p></div><div><span>02</span><b>Submit</b><p>Send the work through the existing manuscript submission flow.</p></div><div><span>03</span><b>Review</b><p>Follow its status and any editorial feedback in your submissions area.</p></div><div><span>04</span><b>Publish</b><p>Approved work can be prepared for the public reading catalogue.</p></div></aside></div></section>}
{portal==='about'&&<section className="author-about section">
 <div className="author-about-hero"><div className="author-about-kicker">THE PERSON BEHIND THE WORDS · AUTHOR PROFILE</div><h2>Kiprotich Aron<br/><em>Wordsmith</em></h2><p className="author-about-standfirst">Poet · Writer · Playwright · Screenwriter · Literature Scholar</p><p className="author-about-motto">Ex nihilo nihil fit · Nothing comes from nothing</p><figure className="author-portrait"><img src="/1790586825777.jpg" alt="Portrait of Kiprotich Aron, author known as Wordsmith" loading="eager"/><figcaption>KIPROTICH ARON · WORDSMITH</figcaption></figure></div>
 <div className="author-about-body">
  <article className="author-about-section"><span className="eyebrow">01 · THE WRITER</span><h3>Where the writing began</h3><p>Kiprotich Aron writes under the name Wordsmith. He is a Kenyan poet, writer, playwright and screenwriter. He began writing in Form Two, and the habit has stayed with him.</p><p>He moves between poetry, fiction, plays and screenwriting. Much of what draws him in is ordinary human life: love, power, memory, injustice, relationships and the things people rarely say out loud.</p></article>
  <article className="author-about-section"><span className="eyebrow">02 · THE LITERATURE</span><h3>Learning to read the world</h3><p>He is pursuing a Bachelor of Education (Arts) in English and Literature at Karatina University. His time with literature has given him another way to look at language, people and the stories we tell.</p><p>For him, literature is not just something to study. It helps us question what we take for granted and see life from another person's side.</p></article>
  <article className="author-about-section"><span className="eyebrow">03 · THE WORK</span><h3>A writer who likes to wander</h3><p>He likes moving between forms and genres. A poem, a stage play and a screenplay ask different things of a writer, and he enjoys the challenge of each.</p><div className="author-project-grid"><div><b>Crime scene, do not cross!</b><p>A crime thriller about murder, power, memory and a past that refuses to stay buried.</p></div><div><b>Childhood Grudges</b><p>A political satire about children born on an island under a cruel system. Their lives are shaped by greed, corruption and the abuse of power.</p></div></div></article>
  <article className="author-about-section"><span className="eyebrow">04 · POETRY</span><h3>What poetry makes possible</h3><p>Poetry gives him room to say some things plainly and approach others from the side. It is where feeling, observation, humour and experiment often meet.</p><p>His poetry includes works such as <em>Salt on Wounds, Out of Humans, My Sagging Face, The Last Tear, Confined by Skirts, Triangular Love</em> and <em>Pigeon the Messenger</em>. <em>A Head Yet To Tassel</em> is among his forthcoming works.</p><p>His poems move between reflection, satire, social observation and experiments with form.</p></article>
  <article className="author-about-section"><span className="eyebrow">05 · BEYOND THE PAGE</span><h3>A place for other voices</h3><p>He is also building Wordsmith, a place where writers can share their work, readers can find new voices and good stories can reach an audience.</p><p>He hopes to play a part in bringing more African stories to the page and screen. And he wants Wordsmith to make room for other writers, not just his own work.</p></article>
  <article className="author-about-section author-about-closing"><span className="eyebrow">06 · THE IDEA</span><h3>The name behind the work</h3><p>Wordsmith is the name Kiprotich writes under. It reflects a simple attachment to words and the possibilities they carry.</p><p>He keeps the phrase <strong>Ex nihilo, nihil fit</strong>: <em>nothing comes from nothing.</em> It is a reminder that ideas need work before they become anything real.</p><div className="destination-actions"><button className="primary" onClick={()=>navigatePortal('read')}>Browse the library <ArrowRight size={16}/></button><button className="editorial-text-action" onClick={()=>navigatePortal('community')}>Meet the community</button></div></article>
 </div>
</section>}
{portal==='terms'&&<Suspense fallback={<div className="portal-loading" role="status">Opening Terms and Conditions…</div>}><TermsAndConditions/></Suspense>}
{portal==='community'&&!user&&<section className="visitor-gate section"><div className="eyebrow">WORDSMITH · THE COMMON ROOM</div><h2>Community is better<br/><em>when you join in.</em></h2><p>You can read published work as a visitor. To follow writers, comment, share ideas or take part in community discussions, create a free Reader account or sign in.</p><button className="primary" onClick={()=>navigatePortal('account')}>Sign in or create a free account <ArrowRight size={16}/></button><button className="quiet" onClick={()=>navigatePortal('read')}>Keep browsing published works</button></section>}

   <section id="contents" className="hero portal-hidden"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> FOR PEOPLE WHO LOVE A GOOD STORY</div><h1>Every story<br/>deserves a reader<br/>who <em>gets it.</em></h1><p>Find a poem you like. Read a story you didn't expect. Share something of your own.</p><div className="hero-actions"><a className="primary" href="#library">Browse the library <ArrowRight size={17}/></a><a className="text-link" href={user?'#dashboard':'#account'}>Go to the writing desk</a></div><div className="hero-note"><span className="note-line"/> Poems, stories, plays, screenplays and more, all in one place.</div></div><div className="hero-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="book-shape"><div className="book-spine"/><span>THE<br/>UNWRITTEN<br/><i>WORLDS</i></span><small>WORDSMITH EDITIONS · VOL. 01</small></div><div className="floating floating-top">There's room<br/>for your next idea.</div><div className="floating floating-bottom"><Feather size={16}/> Put your words to work.</div></div></section>
   <section className="ticker portal-hidden"><span>READ</span><i>✳</i><span>IMAGINE</span><i>✳</i><span>CREATE</span><i>✳</i><span>SHARE</span><i>✳</i><span>READ</span></section>
   {['home','read','collection'].includes(portal)&&<><section id="library" data-home-catalogue="published-work-library" className="library section"><div className={portal==='home'?'home-gallery-toolbar':'section-head'}>{portal==='home'&&<span className="eyebrow">CATALOGUE</span>}{portal!=='home'&&<div><div className="eyebrow">THE READING ROOM</div><h2>Find your next <em>world.</em></h2></div>}<div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search titles, writers, genres" aria-label="Search catalogue"/>{searching&&<small className="searching-label">Searching…</small>}</div></div>
    {portal==='read'?<>
     <div className="shelf-intro"><span>EXPLORE BY FORM</span><p>Pick a kind of writing and browse from there.</p></div>
     <div className="shelf-tiles" aria-label="Browse literary forms">
      <button className="shelf-tile poetry" onClick={()=>{setActiveShelf('Poetry');setActiveGenre('All');setPortal('collection');}}><span className="shelf-number">01 / VERSE</span><strong>Poetry</strong><small>Poems, spoken word, narrative and experimental verse.</small><span className="shelf-bottom">{shelfCounts.Poetry} works <b>↗</b></span></button>
      <button className="shelf-tile stories" onClick={()=>{setActiveShelf('Stories');setActiveGenre('Short story');setPortal('collection');}}><span className="shelf-number">02 / FICTION</span><strong>Short stories</strong><small>Short reads with whole worlds inside them.</small><span className="shelf-bottom">{works.filter(w=>w.category==='Short story').length} works <b>↗</b></span></button>
      <button className="shelf-tile stories" onClick={()=>{setActiveShelf('Stories');setActiveGenre('Novel');setPortal('collection');}}><span className="shelf-number">03 / LONG FICTION</span><strong>Novels</strong><small>Novels to settle into.</small><span className="shelf-bottom">{works.filter(w=>w.category==='Novel').length} works <b>↗</b></span></button>
      <button className="shelf-tile stories" onClick={()=>{setActiveShelf('Stories');setActiveGenre("Children's");setPortal('collection');}}><span className="shelf-number">04 / YOUNG READERS</span><strong>Children's</strong><small>Stories for younger readers.</small><span className="shelf-bottom">{works.filter(w=>w.category==="Children's").length} works <b>↗</b></span></button>
      <button className="shelf-tile plays" onClick={()=>{setActiveShelf('Plays');setActiveGenre('Play');setPortal('collection');}}><span className="shelf-number">05 / DRAMA</span><strong>Plays & drama</strong><small>Plays for the stage, the microphone and beyond.</small><span className="shelf-bottom">{works.filter(w=>w.category==='Play'||w.category.startsWith('Drama:')).length} works <b>↗</b></span></button>
      <button className="shelf-tile film" onClick={()=>{setActiveShelf('Film & Screenplays');setActiveGenre('Screenplay');setPortal('collection');}}><span className="shelf-number">06 / SCREEN</span><strong>Screenplays</strong><small>Writing for film, television and documentary.</small><span className="shelf-bottom">{works.filter(w=>w.category==='Screenplay'||w.category.startsWith('Film:')).length} works <b>↗</b></span></button>
      <button className="shelf-tile other" onClick={()=>{setActiveShelf('Other forms');setActiveGenre('Essay');setPortal('collection');}}><span className="shelf-number">07 / NONFICTION</span><strong>Essays</strong><small>Essays that tell a story, make a case or ask a question.</small><span className="shelf-bottom">{works.filter(w=>w.category==='Essay').length} works <b>↗</b></span></button>
      <button className="shelf-tile other" onClick={()=>{setActiveShelf('Other forms');setActiveGenre('Memoir');setPortal('collection');}}><span className="shelf-number">08 / LIFE WRITING</span><strong>Memoir</strong><small>Life, remembered and written down.</small><span className="shelf-bottom">{works.filter(w=>w.category==='Memoir').length} works <b>↗</b></span></button>
      <button className="shelf-tile other" onClick={()=>{setActiveShelf('Other forms');setActiveGenre('All');setPortal('collection');}}><span className="shelf-number">09 / THE WIDER SHELF</span><strong>All other forms</strong><small>Biography, folklore, travel writing, criticism and more.</small><span className="shelf-bottom">{shelfCounts['Other forms']} works <b>↗</b></span></button>
     </div>
    </>:portal==='collection'?<div className="genre-magazine">
     <div className="genre-masthead"><button className="browse-all" onClick={()=>{setActiveShelf('All');setActiveGenre('All');setPortal('read');}}>← Back to all literary forms</button><span className="eyebrow">WORDSMITH · THE {activeShelf.toUpperCase()} EDITION</span><h2>{activeShelf==='Poetry'?'The Poetry Magazine':activeShelf==='Stories'?'The Fiction Magazine':activeShelf==='Plays'?'The Drama Magazine':activeShelf==='Film & Screenplays'?'The Film & Screenplay Magazine':'The Nonfiction & Literary Forms Magazine'}</h2><p>{activeShelf==='Poetry'?'Poems in all their forms, from quiet lines to spoken word.':activeShelf==='Stories'?'Short stories and novels about love, trouble, mystery and everything in between.':activeShelf==='Plays'?'Plays and scripts written to be heard, seen and performed.':activeShelf==='Film & Screenplays'?'Stories written for the screen, from short films to television.':'Essays, memoirs, criticism and other ways of making sense of the world.'}</p></div>
     {user&&accountType==='writer'&&<button className="section-create-button" type="button" onClick={openNewForSection}><span className="section-create-icon"><Plus size={30}/></span><span className="section-create-copy"><strong>Add to {activeShelf==='Stories'?'Stories':activeShelf}</strong><small>{activeGenre==='All'?'Start a new work in this literary section.':'Start a new '+(FORM_GENRES[activeShelf].find(g=>g.value===activeGenre)?.label??activeGenre)+' and submit it for review.'}</small></span><span className="section-create-arrow"><ArrowRight size={20}/></span></button>}{activeGenre==='All'&&<div className="genre-grid">{FORM_GENRES[activeShelf].map((genre,index)=><button className={activeGenre===genre.value?'genre-card active':'genre-card'} key={genre.value} onClick={()=>setActiveGenre(activeGenre===genre.value?'All':genre.value)}><span>{String(index+1).padStart(2,'0')} / GENRE</span><strong>{genre.label}</strong><small>{genre.description}</small><b>{works.filter(w=>w.category===genre.value).length} works ↗</b></button>)}</div>}
    </div>:null}
    {portal!=='read'&&<>
    {portal!=='home'&&<div className="catalogue-bar"><div><span className="eyebrow">{activeShelf==='All'?'THE COLLECTION':'THE '+activeShelf.toUpperCase()+' COLLECTION'}</span><h3>{activeShelf==='All'?'Browse the whole library':activeGenre==='All'?activeShelf+' · All genres':FORM_GENRES[activeShelf].find(g=>g.value===activeGenre)?.label??activeShelf}</h3></div><button className="browse-all" onClick={()=>{setActiveShelf('All');setActiveGenre('All');setPortal('home');}}>View all works <ArrowRight size={15}/></button></div>}
    {portal==='home'?<div className="home-gallery-count" aria-live="polite">{searching?'Searching…':filtered.length+' '+(filtered.length===1?'work':'works')}</div>:<div className="catalogue-controls"><div className="catalogue-result-count" aria-live="polite">{searching?'Searching the library…':filtered.length+' '+(filtered.length===1?'published work':'published works')}</div><div className="catalogue-sort" role="group" aria-label="Sort published works"><span>Sort</span>{searchResults!==null&&<button type="button" className={catalogueSort==='relevance'?'active':''} aria-pressed={catalogueSort==='relevance'} onClick={()=>setCatalogueSort('relevance')}>Relevance</button>}<button type="button" className={catalogueSort==='newest'?'active':''} aria-pressed={catalogueSort==='newest'} onClick={()=>setCatalogueSort('newest')}>Newest</button><button type="button" className={catalogueSort==='title'?'active':''} aria-pressed={catalogueSort==='title'} onClick={()=>setCatalogueSort('title')}>Title A-Z</button><button type="button" className={catalogueSort==='author'?'active':''} aria-pressed={catalogueSort==='author'} onClick={()=>setCatalogueSort('author')}>Author A-Z</button></div>{(activeShelf!=='All'||activeGenre!=='All'||query.trim())&&<button type="button" className="catalogue-clear" onClick={()=>{setQuery('');setSearchResults(null);setActiveShelf('All');setActiveGenre('All');}}>Clear filters</button>}</div>}
    
    {catalogueError&&<div className="catalogue-error" role="alert" aria-live="polite"><div><b>Wordsmith is currently under maintenance in the Library.</b><p>We will be back soon. The rest of Wordsmith remains available.</p><small>{works.length?'Your last saved catalogue is still available. The Library will refresh automatically when the connection returns.':'The Library is temporarily unable to load published works.'}</small></div><button type="button" className="quiet" onClick={()=>void loadCatalogue()} disabled={loading}>{loading?'Retrying…':'Try again'}</button></div>}
    {loading&&!works.length?<p className="muted" role="status">Opening the shelves…</p>:filtered.length?portal==='home'?<div className="work-grid home-gallery-grid">{filtered.map(w=><button className="work-card home-gallery-card" key={w.work_id} onClick={()=>openWork(w)} aria-label={'Read '+w.title}><div className="cover">{w.cover?<img src={w.cover} alt={w.title} loading="lazy"/>:<div className="cover-placeholder"><BookOpen size={28}/><span>WORDSMITH</span></div>}</div><div className="home-gallery-caption"><h3>{w.title}</h3><span>{w.author}</span>{w.series_id&&<small className={w.series_status==='completed'?'series-inline-status complete':'series-inline-status ongoing'}>{w.series_status==='completed'?'Complete':'Ongoing'} · Part {w.part_number}</small>}</div></button>)}</div>:<div className="work-grid">{filtered.map(w=><button className="work-card" key={w.work_id} onClick={()=>openWork(w)}><div className="cover">{w.cover?<img src={w.cover} alt={w.title}/>:<div className="cover-placeholder"><BookOpen size={34}/><span>WORDSMITH</span></div>}<span className="category">{w.category}</span></div><div className="work-meta"><h3>{w.title}</h3><p>by {w.author}</p>{w.series_id&&<small className={w.series_status==='completed'?'series-inline-status complete':'series-inline-status ongoing'}>{w.series_status==='completed'?'SERIES COMPLETE':'TO BE CONTINUED'} · Part {w.part_number}</small>}<small>{w.summary}</small></div></button>)}</div>:loading?<p className="muted" role="status">Refreshing the shelves…</p>:catalogueError?null:<div className="empty"><Library size={28}/><h3>{activeShelf==='All'?'The shelves are waiting.':'The '+activeShelf.toLowerCase()+' shelf is waiting.'}</h3><p>{query?'No works match that search yet. Try another title or browse all works.':activeGenre!=='All'?'No published works in this genre yet.':'Published works in this section will appear here as they are added to the library.'}</p></div>}
    </>}
   </section></>}
   <section id="mission" className="manifesto section portal-hidden"><div className="manifesto-symbol"><Feather size={34}/></div><div><div className="eyebrow">MORE THAN A READING PLATFORM</div><h2>Stories don't stay on the page.</h2><p>Wordsmith brings readers and writers together. Read something, share your work, talk about what you've read and find people who care about stories as much as you do.</p></div></section>
   
   <section id="write" className="writer section portal-hidden"><div><div className="eyebrow">THE WRITING ROOM</div><h2>Make room<br/><em>for the work.</em></h2><p>Write here, save a draft, bring in a document and keep working until it's ready. Your drafts stay private unless you choose to submit them.</p><a className="primary" href={user?'#dashboard':'#account'}>{user?'Open my writing desk':'Join the writing room'} <ArrowRight size={17}/></a></div><div className="editor-preview"><div className="editor-bar"><span/><span/><span/><small>UNTITLED MANUSCRIPT</small></div><div className="paper"><small>CHAPTER ONE</small><h3>The beginning</h3><div className="skeleton long"/><div className="skeleton"/><div className="skeleton medium"/><div className="gap"/><div className="skeleton long"/><div className="skeleton medium"/></div><div className="editor-caption"><PenLine size={16}/> A fresh page. Your next idea.</div></div></section>
   {user&&(['community','library','account'].includes(portal)||(portal==='editorial'&&isOwner)||(portal==='studio'&&(writeView==='manuscripts'||writeView==='submissions')))&&<section id="dashboard" className={`dashboard section workspace-${portal}`}>
    {portal==='studio'&&<button className="hub-back" onClick={()=>setWriteView('hub')}>← Back to writing destinations</button>}
    <div className="dash-heading"><div><div className="eyebrow">{portal==='account'?'YOUR CONTRIBUTOR SPACE':portal==='editorial'?'PUBLICATION MANAGEMENT':'YOUR PRIVATE WORKSPACE'}</div><h2>{portal==='account'?'Profile & settings':portal==='editorial'?'Editorial operations':portal==='library'?'Your reading shelf':portal==='studio'?(writeView==='submissions'?'Submission desk':'My manuscripts'):'Community space'}</h2><p>{portal==='studio'?(writeView==='submissions'?'Follow editorial decisions, feedback and the publication journey for each work.':'Manage your drafts and every manuscript you have created.'):portal==='account'?'Your public identity and account controls. Private manuscripts remain private.':portal==='editorial'?'Review submissions and manage the publication process.':'Your WORDSMITH workspace.'}</p></div>{(portal==='account'||portal==='studio')&&tab==='manuscripts'&&<button className="primary" onClick={openNew}><Plus size={17}/> New manuscript</button>}</div>
    {portal==='account'&&user&&tab==='home'&&<section className="account-overview" aria-label="Account overview">
     <div className="account-overview-main">
      <div className="account-overview-avatar" aria-label="Profile photograph">{profilePhoto?<img src={profilePhoto} alt="Your profile"/>:<span>{(profileName||fullName||user||'W').trim().split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()}</span>}</div>
      <div className="account-overview-identity"><span className="eyebrow">YOUR WORDSMITH ACCOUNT</span><h3>{profileName||fullName||'Welcome to WORDSMITH'}</h3><p>{user}</p><span className={accountType==='writer'?'account-role-pill writer':'account-role-pill reader'}>{accountType==='writer'?<Feather size={13}/>:<BookOpen size={13}/>} {accountType==='writer'?'Writer account':'Reader account'}</span></div>
     </div>
     <div className="account-overview-actions">
      {accountType==='writer'?<><button className="account-shortcut" type="button" onPointerEnter={()=>preloadPortal('studio')} onPointerDown={()=>preloadPortal('studio')} onFocus={()=>preloadPortal('studio')} onClick={()=>navigatePortal('studio')}><PenLine size={15}/> Writing Studio</button><button className="account-shortcut" type="button" onClick={()=>{navigatePortal('studio');setWriteView('submissions');setTab('manuscripts');}}>My submissions</button></>:<><button className="account-shortcut" type="button" onClick={()=>navigatePortal('library')}><Library size={15}/> My reading library</button><button className="account-shortcut account-upgrade" type="button" onClick={()=>void becomeWriter()} disabled={busy}><Feather size={15}/> Become a Writer</button></>}
      <button className="danger-button account-logout-button" type="button" onClick={()=>void logout()} disabled={busy} aria-label="Log out of your WORDSMITH account"><LogOut size={15}/> Log out of Wordsmith</button>
     </div>
     {accountType==='writer'&&<div className="account-overview-stats" aria-label="Writing activity">
      <div><strong>{mine.length}</strong><span>My works</span></div><div><strong>{submissionCounts.submissions}</strong><span>Submissions</span></div><div><strong>{submissionCounts.published}</strong><span>Published</span></div>
     </div>}
    </section>}
    {portal==='account'&&user&&tab==='home'&&uid&&<ReadingStreak userId={uid}/>}
    {portal==='account'&&tab==='home'&&<div className="destination-grid account-portal-grid"><button className="destination-card featured" onClick={()=>setTab('works')}><span>01 · IDENTITY</span><strong>Profile</strong><small>Manage your public author name, biography, interests and profile photograph.</small><b>Open profile ↗</b></button><button className="destination-card" onClick={()=>setTab('library')}><span>02 · READING</span><strong>My reading shelf</strong><small>Continue reading, revisit saved works and discover writers you follow.</small><b>Open my library ↗</b></button>{accountType==='writer'&&<button className="destination-card" onClick={()=>setTab('manuscripts')}><span>03 · YOUR WORK</span><strong>My manuscripts</strong><small>Open drafts, review submission progress and manage your writing.</small><b>Open manuscripts ↗</b></button>}{accountType==='writer'&&<button className="destination-card" onClick={()=>setTab('ideas')}><span>04 · IDEAS</span><strong>Submit an idea</strong><small>Share a proposal or suggestion for the WORDSMITH literary house.</small><b>Open ideas ↗</b></button>}<button className="destination-card" onClick={()=>setTab('security')}><span>05 · ACCOUNT</span><strong>Security & settings</strong><small>Manage sign-in details, password recovery and personal data export.</small><b>Open security ↗</b></button>{isOwner&&<button className="destination-card owner-destination" onPointerEnter={()=>preloadPortal('editorial')} onPointerDown={()=>preloadPortal('editorial')} onFocus={()=>preloadPortal('editorial')} onClick={()=>navigatePortal('editorial')}><span>06 · OWNER ACCESS</span><strong>Editorial desk</strong><small>Review manuscripts, manage members, moderate the community and access platform controls.</small><b>Open owner desk ↗</b></button>}</div>}
    {portal==='account'&&tab!=='home'&&<div className="account-section-heading account-subportal-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h3>{tab==='works'?'Your profile':tab==='library'?'My reading shelf':tab==='manuscripts'?'My manuscripts':tab==='ideas'?'Your ideas':tab==='security'?'Security & settings':'Account'}</h3><p>{tab==='works'?'Manage your public identity and author profile.':tab==='library'?'Your personal reading collection, saved works and reading progress.':tab==='manuscripts'?'Your private drafts and publication journey.':tab==='ideas'?'Ideas and proposals you have shared with WORDSMITH.':'Manage your account security and personal information.'}</p></div><button className="quiet" onClick={()=>setTab('home')}>← Back to Account</button></div>}{portal==='editorial'&&isOwner&&tab!=='home'&&<div className="account-section-heading account-subportal-heading"><div><span className="eyebrow">WORDSMITH · EDITORIAL</span><h3>{tab==='admin'?'Manuscript review':tab==='directory'?'Registered members':tab==='forbidden'?'Owner controls':'Editorial desk'}</h3><p>{tab==='admin'?'Review submissions and manage publication decisions.':tab==='directory'?'Manage and review registered reader and writer accounts.':'Manage platform settings and owner-only controls.'}</p></div><button className="quiet" onClick={()=>setTab('home')}>← Back to Editorial</button></div>}{portal==='editorial'&&isOwner&&tab==='home'&&<div className="destination-grid editorial-portal-grid"><button className="destination-card featured" onClick={()=>setTab('admin')}><span>01 · PUBLICATION</span><strong>Manuscript review</strong><small>Review submissions, return revisions, decline or approve manuscripts, and publish approved work.</small><b>Open submission queue ({adminWorks.length}) ↗</b></button><button className="destination-card" onClick={()=>navigatePortal('community')}><span>02 · COMMUNITY</span><strong>Community moderation</strong><small>Open the community review queue to approve or moderate reader and writer posts.</small><b>Open community review ↗</b></button><button className="destination-card" onClick={()=>{setTab('directory');void loadAdminUsers(1,false);}}><span>03 · PEOPLE</span><strong>Registered members</strong><small>Find readers and writers, check account verification, see recent activity and review contribution totals.</small><b>Open member directory ↗</b></button><button className="destination-card" onClick={()=>setTab('forbidden')}><span>04 · PLATFORM</span><strong>Owner controls</strong><small>Manage platform-level controls and promotional settings reserved for the owner.</small><b>Open owner controls ↗</b></button></div>}
    {tab==='library'&&portal==='account'&&uid&&<Suspense fallback={<div className="portal-loading" role="status">Opening your library…</div>}><MyLibrary userId={uid} notify={setNotice} onOpenWork={openWork} onOpenAuthor={setSelectedAuthor}/></Suspense>}
    {tab==='works'&&portal==='account'&&<>
   <div className="profile-editor" id="profile-editor"><div className="profile-editor-heading"><div><span className="eyebrow">YOUR CONTRIBUTOR PROFILE</span><h3>How readers meet the writer.</h3></div>{profilePhoto&&<img src={profilePhoto} alt="Current profile portrait"/>}</div><div className="profile-editor-grid"><label>Public author name<input value={profileName} maxLength={80} onChange={e=>setProfileName(e.target.value)} placeholder="Your writing name"/></label><label>Interests and literary fields<input value={profileInterests} maxLength={180} onChange={e=>setProfileInterests(e.target.value)} placeholder="Poetry, fiction, theatre…"/></label><label className="profile-bio-field">Short biography<textarea rows={3} maxLength={600} value={profileBio} onChange={e=>setProfileBio(e.target.value)} placeholder="Tell readers a little about your writing and what you care about."/></label><label className="profile-name-privacy"><input type="checkbox" checked={showName} onChange={e=>setShowName(e.target.checked)}/><span>Show my name on public comments and shared quote cards<small>This does not change the author byline on works you publish.</small></span></label><label>Profile photograph<input key={profileVersion} type="file" accept="image/*" onChange={e=>setProfilePhotoFile(e.target.files?.[0]??null)}/><small>{profilePhotoFile?profilePhotoFile.name:'Optional · uploaded securely to your profile image storage'}</small></label></div><div className="profile-editor-footer"><small>Your name, biography, interests and photograph are public. Your email and private drafts are not displayed here.</small><div className="profile-actions"><button className="quiet" onClick={saveProfile} disabled={busy}>{busy?'Saving…':'Save contributor profile'}</button></div></div></div></>}
    {tab==='manuscripts'&&<div className="account-manuscripts">
     <div className="account-section-heading"><div><h3>{portal==='studio'&&writeView==='submissions'?'Your submissions':'Your manuscripts'}</h3><p>{portal==='studio'&&writeView==='submissions'?'Only manuscripts sent to the editorial desk appear here. Drafts remain in My manuscripts.':'All your saved manuscripts, including drafts and works already sent for review.'}</p></div><button className="quiet" onClick={()=>void loadDashboard()} disabled={busy}>Refresh records</button></div>
     {(portal!=='studio'||writeView==='submissions')&&<section className="submission-passport-dashboard" aria-label="Submission overview">
      <div className="submission-overview-heading"><div><span className="eyebrow">YOUR PUBLICATION JOURNEY</span><h3>Submission desk</h3><p>Track each manuscript from private draft to publication. Your work stays yours.</p></div><span className="submission-total">{portal==='studio'&&writeView==='submissions'?submissionCounts.submissions:submissionCounts.all} {portal==='studio'&&writeView==='submissions'?'submissions':'works'}</span></div>
      <div className="submission-metrics">
       <button className={submissionFilter==='all'?'active':''} onClick={()=>setSubmissionFilter('all')}><b>{portal==='studio'&&writeView==='submissions'?submissionCounts.submissions:submissionCounts.all}</b><span>{portal==='studio'&&writeView==='submissions'?'All submissions':'All works'}</span></button>
       {(portal!=='studio'||writeView!=='submissions')&&<button className={submissionFilter==='draft'?'active':''} onClick={()=>setSubmissionFilter('draft')}><b>{submissionCounts.draft}</b><span>Drafts</span></button>}
       <button className={submissionFilter==='submitted'?'active':''} onClick={()=>setSubmissionFilter('submitted')}><b>{submissionCounts.submitted}</b><span>In review</span></button>
       <button className={submissionFilter==='returned'?'active':''} onClick={()=>setSubmissionFilter('returned')}><b>{submissionCounts.returned}</b><span>Revision requested</span></button>
       <button className={submissionFilter==='approved'?'active':''} onClick={()=>setSubmissionFilter('approved')}><b>{submissionCounts.approved}</b><span>Approved</span></button>
       <button className={submissionFilter==='published'?'active':''} onClick={()=>setSubmissionFilter('published')}><b>{submissionCounts.published}</b><span>Published</span></button>
       <button className={submissionFilter==='declined'?'active':''} onClick={()=>setSubmissionFilter('declined')}><b>{submissionCounts.declined}</b><span>Declined</span></button>
      </div>
      <label className="submission-search"><Search size={16}/><input value={submissionSearch} onChange={e=>setSubmissionSearch(e.target.value)} placeholder="Find a manuscript by title, form or reference…" aria-label="Search manuscripts"/></label>
     </section>}
    
   
     {visibleManuscripts.length?<div className="my-work-list">{visibleManuscripts.map(w=>{
      const events=submissionEvents.filter(event=>event.work_id===w.id).slice().sort((a,b)=>new Date(a.created_at).getTime()-new Date(b.created_at).getTime());
      return <article className="my-work submission-work" key={w.id}><div className="submission-work-main">
       <div className="submission-work-heading"><div><strong>{w.title}</strong><small>{w.category} · Updated {new Date(w.updated_at).toLocaleDateString()}</small></div><span className={'status '+w.status}>{submissionLabel(w.status)}</span></div>
       {w.submission_ref&&<p className="submission-reference"><b>Tracking reference</b> {w.submission_ref}</p>}
       {w.submitted_at&&<small>Submitted {new Date(w.submitted_at).toLocaleDateString()}</small>}
       {w.review_feedback&&<p className="editor-note"><b>Editorial feedback:</b> {w.review_feedback}</p>}
       {!w.review_feedback&&w.note&&<p className="editor-note"><b>Editor's note:</b> {w.note}</p>}
       <details className="submission-passport-timeline"><summary><span>Submission passport</span><small>{events.length} recorded updates</small></summary>
        {submissionEventsError?<p className="submission-history-error" role="alert">{submissionEventsError} The absence of a timeline here does not mean your submission history is empty.</p>:events.length?<ol className="submission-timeline">{events.map(event=><li key={event.id}><div><strong>{event.event_type==='submitted'?'Manuscript submitted':event.event_type==='feedback'?'Editorial feedback':event.to_status?'Status changed to '+submissionLabel(event.to_status):'Submission updated'}</strong><small>{new Date(event.created_at).toLocaleString()}</small></div>{event.message&&<p>{event.message}</p>}</li>)}</ol>:<p className="muted">No event history has been recorded for this manuscript yet. Future submission changes will appear here.</p>}
        <button className="quiet submission-download" onClick={()=>downloadSubmissionPassport(w)}><Download size={14}/> Download submission passport</button>
       </details>
      </div><div className="submission-work-actions"><button className="quiet submission-edit" onClick={()=>openEdit(w)}><PenLine size={15}/> {w.status==='published'?'Edit published work':'Edit'}</button><button type="button" className="danger-button submission-delete" onClick={()=>void deleteManuscript(w)} disabled={busy}><Trash2 size={14}/> {w.status==='published'?'Delete published work':'Delete manuscript'}</button></div></article>;
     })}</div>:mine.length?<div className="empty"><FileText size={26}/><h3>{portal==='studio'&&writeView==='submissions'?'No submissions yet.':'No matching manuscripts.'}</h3><p>{portal==='studio'&&writeView==='submissions'?'Your private drafts will not appear here. Use Submit a manuscript when your work is ready for editorial review.':'Try another status or search term.'}</p><button className="quiet" onClick={()=>{setSubmissionFilter('all');setSubmissionSearch('');}}>Clear filters</button></div>:<div className="empty"><PenLine size={26}/><h3>Your desk is clear.</h3><p>Create your first manuscript from the Write section.</p></div>}
    </div>}
    {tab==='security'&&<div className="account-security"><div className="account-security-card"><div className="account-security-icon"><ShieldCheck size={20}/></div><div><h3>Sign-in details</h3><p>Your Wordsmith account is connected to this email address.</p><strong>{user}</strong></div></div><div className="account-security-card"><div className="account-security-icon"><KeyRound size={20}/></div><div><h3>Password</h3><p>We will send a secure password-reset link to your account email.</p><button className="quiet" onClick={()=>void resetPassword(user??'')} disabled={busy}>Send password reset link</button></div></div><div className="account-security-card"><div className="account-security-icon"><Download size={20}/></div><div><h3>Your personal data</h3><p>Download a copy of your manuscripts, profile and available account activity.</p><button className="quiet" onClick={exportMyData} disabled={exporting||busy}>{exporting?'Preparing export…':'Export my data'}</button></div></div><div className="account-security-card account-signout-card"><div><h3>Sign out of Wordsmith</h3><p>This device will no longer be signed in to your account.</p></div><button className="danger-button" onClick={()=>void logout()} disabled={busy}><LogOut size={15}/> Sign out</button></div></div>}
    {tab==='ideas'&&<div className="idea-form"><h3>Leave an idea. Help build Kenya's story industry.</h3><label>Idea title<input value={ideaTitle} onChange={e=>setIdeaTitle(e.target.value)} placeholder="A project, feature or story-world idea"/></label><label>Tell us about it<textarea value={ideaBody} onChange={e=>setIdeaBody(e.target.value)} rows={5} placeholder="Describe the idea in your own words…"/></label><button className="primary" onClick={submitIdea} disabled={busy}><Send size={15}/> Submit idea</button></div>}
    {tab==='forbidden'&&isOwner&&<Suspense fallback={<div className="portal-loading" role="status">Opening owner controls…</div>}><ForbiddenPanel notify={setNotice}/></Suspense>}
    {tab==='admin'&&isOwner&&<div className="my-work-list">{adminWorks.length?adminWorks.map(w=><div className="admin-work" key={w.id}><div><strong>{w.title}</strong><small>{w.author} · {w.category} · {submissionLabel(w.status)}</small>{w.submission_ref&&<p className="submission-reference"><b>Tracking reference</b> {w.submission_ref}</p>}<p>{w.summary}</p></div><div className="admin-actions"><textarea value={reviewNote[w.id]??w.review_feedback??w.note??''} onChange={e=>setReviewNote(s=>({...s,[w.id]:e.target.value}))} placeholder="Reviewer feedback (visible to the writer)"/><button className="quiet" onClick={()=>review(w,'returned')} disabled={busy}>Return</button><button className="quiet" onClick={()=>review(w,'declined')} disabled={busy}>Decline</button><button className="quiet" onClick={()=>review(w,'approved')} disabled={busy}>Approve</button><button className="primary" onClick={()=>publish(w)} disabled={busy||w.status!=='approved'}>Publish</button></div></div>):<div className="empty">No submissions are waiting for review.</div>}</div>}{tab==='directory'&&isOwner&&<section className="admin-directory">
     <div className="admin-directory-heading"><div><span className="eyebrow">WORDSMITH · PEOPLE</span><h3>Registered members</h3><p>A private owner-only directory of reader and writer accounts. Names are shown when available; otherwise the email address is used.</p></div><button className="quiet" onClick={()=>void loadAdminUsers(1,false)} disabled={adminUsersLoading}><Search size={14}/> {adminUsersLoading?'Refreshing…':'Refresh directory'}</button></div>
     <div className="admin-directory-tools"><label className="admin-directory-search"><Search size={16}/><input value={adminUsersSearch} onChange={e=>setAdminUsersSearch(e.target.value)} placeholder="Search names or email addresses…" aria-label="Search registered members"/></label><select value={adminUsersType} onChange={e=>setAdminUsersType(e.target.value as 'all'|'writer'|'reader')} aria-label="Filter account type"><option value="all">All account types</option><option value="writer">Writers</option><option value="reader">Readers</option></select><button className="quiet" onClick={exportAdminUsers} disabled={!adminUsers.length}>Export CSV</button></div>
     <div className="admin-directory-stats"><div><strong>{adminUsers.length}</strong><span>Accounts loaded</span></div><div><strong>{adminUsers.filter(person=>person.account_type==='writer').length}</strong><span>Writers loaded</span></div><div><strong>{adminUsers.filter(person=>person.account_type==='reader').length}</strong><span>Readers loaded</span></div><div><strong>{adminUsers.filter(person=>!person.email_confirmed_at).length}</strong><span>Awaiting verification</span></div></div>
     {adminUsersError&&<div className="admin-directory-error" role="alert">{adminUsersError}<button className="quiet" onClick={()=>void loadAdminUsers(1,false)}>Try again</button></div>}
     {adminUsersLoading&&!adminUsers.length?<div className="empty">Loading registered members…</div>:null}
     {!adminUsersLoading&&!adminUsersError&&!adminUsers.length?<div className="empty">No registered accounts were returned.</div>:null}
     <div className="admin-directory-list">{adminUsers.filter(person=>(adminUsersType==='all'||person.account_type===adminUsersType)&&(!adminUsersSearch.trim()||[person.display_name,person.email].some(value=>value.toLocaleLowerCase().includes(adminUsersSearch.trim().toLocaleLowerCase())))).map(person=><article className="admin-person" key={person.id}><div className="admin-person-identity"><span className="admin-person-avatar">{(person.display_name||person.email||'?').trim().charAt(0).toUpperCase()}</span><div><strong>{person.display_name||person.email}</strong><a href={'mailto:'+person.email}>{person.email}</a><small>Joined {new Date(person.created_at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}</small></div></div><div className="admin-person-tags"><span className={'admin-person-role '+person.account_type}>{person.account_type==='reader'?'Reader':'Writer'}</span><span className={person.email_confirmed_at?'admin-verified':'admin-unverified'}>{person.email_confirmed_at?'Email verified':'Email not verified'}</span></div><div className="admin-person-activity"><span><b>{person.manuscripts_count}</b> manuscripts</span><span><b>{person.published_count}</b> published</span><span><b>{person.ideas_count}</b> ideas</span><small>{person.last_sign_in_at?'Last active '+new Date(person.last_sign_in_at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'Has not signed in yet'}</small></div></article>)}</div>
     {adminUsers.filter(person=>(adminUsersType==='all'||person.account_type===adminUsersType)&&(!adminUsersSearch.trim()||[person.display_name,person.email].some(value=>value.toLocaleLowerCase().includes(adminUsersSearch.trim().toLocaleLowerCase())))).length===0&&adminUsers.length>0?<div className="empty">No members match those filters.</div>:null}
     {adminUsersHasMore&&<div className="admin-directory-more"><button className="quiet" onClick={()=>void loadAdminUsers(adminUsersPage+1,true)} disabled={adminUsersLoading}>{adminUsersLoading?'Loading…':'Load more members'}</button></div>}
     <p className="admin-directory-footnote">Private account information is visible only to verified WORDSMITH owners. This directory does not expose passwords, phone numbers, private biographies or manuscript contents.</p>
    </section>}
    
    {portal==='community'&&uid&&<Suspense fallback={<div className="portal-loading" role="status">Opening the community…</div>}><Community userId={uid} isOwner={isOwner} notify={setNotice} onOpenWork={openWork} onlineMemberIds={onlineMemberIds} initialTab={communityView} onTabChange={next=>setCommunityView(next==='quotes'?'quotes':'for-you')}/></Suspense>}

   </section>}
   {portal==='community'&&!uid&&<section className="community-guest-space section"><Suspense fallback={<div className="portal-loading" role="status">Opening shared passages…</div>}><QuoteWall notify={setNotice} onOpenWork={openWork}/></Suspense><div className="hub-signin">Join the conversation, follow writers and save discussions. <button onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}>Sign in or create an account</button></div></section>}
   {portal==='editorial'&&!user&&<section className="destination-feature section"><div className="destination-feature-main"><span className="eyebrow">EDITORIAL ACCESS</span><h2>Sign in to open<br/><em>the editorial desk.</em></h2><p>The Editorial portal is visible to everyone, but its review queues and owner controls require an authorised WORDSMITH owner account.</p><button className="primary" onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}>Sign in to WORDSMITH</button></div></section>}{portal==='editorial'&&user&&!isOwner&&<section className="destination-feature section"><div className="destination-feature-main"><span className="eyebrow">RESTRICTED WORKSPACE</span><h2>Editorial access<br/><em>is owner-only.</em></h2><p>Your account is signed in, but the platform has not verified it as an owner. No editorial controls are exposed.</p></div></section>}{portal==='studio'&&writeView==='hub'&&<section className="destination-hub section"><div className="hub-eyebrow">THE WRITER'S PATH</div><h2>What are you working on?</h2><p className="hub-lead">One writing workspace for drafting, organising, submitting and publishing your work.</p><div className="destination-grid">{accountType==='writer'&&<button className="destination-card featured" onClick={()=>{if(!user){navigatePortal('account');setNotice('Sign in to open your private writing studio.');return;}setTab('manuscripts');setWriteView('studio');}}><span>01 · CREATE</span><strong>Writing Studio</strong><small>Build poems, stories, plays and screenplays. Organise chapters, scenes, characters, research and revisions.</small><b>Open studio ↗</b></button>}{accountType==='writer'&&<button className="destination-card" onClick={()=>{if(!user){navigatePortal('account');setNotice('Sign in to view your manuscripts.');return;}setTab('manuscripts');setWriteView('manuscripts');}}><span>02 · YOUR WORK</span><strong>My manuscripts</strong><small>Find drafts, edit your work, see feedback and follow submission progress.</small><b>View manuscripts ↗</b></button>}{accountType==='writer'&&<button className="destination-card" onClick={()=>{if(!user){navigatePortal('account');setNotice('Sign in to track your submissions.');return;}setTab('manuscripts');setSubmissionFilter('all');setSubmissionSearch('');setWriteView('submissions');}}><span>03 · PUBLISH</span><strong>Submissions</strong><small>Track manuscripts already sent for editorial review, feedback and publication decisions.</small><b>Track submissions ↗</b></button>}{accountType==='writer'&&<button className="destination-card submit-destination" onClick={()=>{if(!user){navigatePortal('account');setNotice('Sign in to submit a manuscript.');return;}openNew();}}><span>04 · SEND YOUR WORK</span><strong>Submit a manuscript</strong><small>Open the original submission form, prepare your work and send it to the editorial desk.</small><b>Start a submission ↗</b></button>}<button className="destination-card" onPointerEnter={()=>preloadPortal('beta')} onPointerDown={()=>preloadPortal('beta')} onFocus={()=>preloadPortal('beta')} onClick={()=>navigatePortal('beta')}><span>05 · READ TOGETHER</span><strong>Beta Reading</strong><small>Create password-protected reading rounds, share frozen chapters and collect private reader feedback.</small><b>Enter beta reading ↗</b></button>{user&&accountType==='reader'&&<button className="destination-card" onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}><span>06 · WRITER ACCESS</span><strong>Become a Writer</strong><small>Open your account settings to unlock the full Writing Studio and manuscript submission tools.</small><b>View account options ↗</b></button>}</div>{accountType==='writer'&&<div className="writing-publication-path" aria-label="The publishing pathway"><div><span>01</span><b>Prepare</b><small>Develop your manuscript.</small></div><div><span>02</span><b>Submit</b><small>Send it for consideration.</small></div><div><span>03</span><b>Review</b><small>Receive an editorial decision.</small></div><div><span>04</span><b>Publish</b><small>Approved work reaches readers.</small></div></div>}{!user&&<p className="hub-signin">Sign in to create and manage private manuscripts. <button onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}>Sign in / Create account</button></p>}{user&&accountType==='reader'&&<p className="hub-note">Your Reader account can join Beta Reading. The Writing Studio, private manuscripts and submissions are available to Writer accounts.</p>}</section>}{portal==='studio'&&writeView==='studio'&&<><button className="hub-back" data-studio-route="creative-studio-only" onClick={()=>setWriteView('hub')}>← Back to writing destinations</button>{uid?<Suspense fallback={<div className="portal-loading" role="status">Opening the Writing Studio…</div>}><CreativeStudio userId={uid} notify={setNotice}/></Suspense>:<div className="portal-loading studio-session-loading" role="status">{user?'Restoring your secure writing session…':'Sign in to open your private Writing Studio.'}{!user&&<button className="primary" onPointerEnter={()=>preloadPortal('account')} onPointerDown={()=>preloadPortal('account')} onFocus={()=>preloadPortal('account')} onClick={()=>navigatePortal('account')}>Sign in</button>}</div>}</>}
   
   
   
   {portal==='studio'&&writeView==='beta'&&<section className="beta-workspace section"><button className="hub-back" onClick={()=>setWriteView('hub')}>← Back to writing destinations</button><Suspense fallback={<div className="portal-loading" role="status">Opening Beta Reading…</div>}><BetaReading userId={uid} onSignIn={()=>navigatePortal('account')} notify={setNotice}/></Suspense></section>}{portal==='account'&&!user&&<section id="account" className="account-section section"><div className="auth-welcome-copy"><div className="eyebrow">COME ON IN</div><h2>For readers,<br/><em>writers and the curious.</em></h2><p>Read work by other writers, meet people who love literature and make a little room for your own writing.</p><p className="visitor-explanation">You can browse the public catalogue and read published work without creating an account. Sign in only when you want to save, follow, comment, message or write.</p><p className="auth-returning">Already have an account? <button className="auth-inline-link" onClick={()=>setAuthMode('signin')}>Sign in</button></p></div><div className="auth-card auth-entry-card">{authMode==='welcome'?<><h3>Please sign up if you don't have an account.</h3><p className="auth-card-intro">Choose how you want to begin. You can become a writer later.</p><div className="account-kind-grid"><button type="button" className="account-kind-card" onClick={()=>{setAccountType('reader');setAuthMode('signup');setNotice('');}}><span className="account-kind-icon"><BookOpen size={22}/></span><strong>As a Reader</strong><small>Discover books, save your shelf, follow writers and join conversations.</small><b>Create Reader account <ArrowRight size={15}/></b></button><button type="button" className="account-kind-card" onClick={()=>{setAccountType('writer');setAuthMode('signup');setNotice('');}}><span className="account-kind-icon"><Feather size={22}/></span><strong>As a Writer</strong><small>Build manuscripts, use the Writing Studio and submit work for publication.</small><b>Create Writer account <ArrowRight size={15}/></b></button></div><button className="quiet visitor-access-link" type="button" onClick={()=>{setNotice('');navigatePortal('home');}}>Continue as a visitor <ArrowRight size={15}/></button><button className="quiet password-reset" onClick={()=>setAuthMode('signin')}>I already have an account · Sign in</button></>:<><div className="auth-card-heading"><button className="auth-back-link" onClick={()=>{setAuthMode('welcome');setNotice('');}}>← Back</button><span className="eyebrow">{authMode==='signup'?'CREATE YOUR ACCOUNT':'WELCOME BACK'}</span><h3>{authMode==='signup'?'Join WORDSMITH as a '+(accountType==='writer'?'Writer':'Reader'):'Sign in to WORDSMITH'}</h3></div>{authMode==='signup'&&<label>Your name<input type="text" autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your full name or writing name" maxLength={80}/></label>}<label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" autoComplete={authMode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={authMode==='signup'?'At least 8 characters':'Your password'}/></label>{authMode==='signup'&&<label className="age-confirmation"><input type="checkbox" checked={ageConfirmed} onChange={e=>setAgeConfirmed(e.target.checked)}/><span>I confirm that I am 18 years or older. WORDSMITH accounts are currently for adults only.</span></label>}<div className="auth-actions">{authMode==='signup'?<button className="primary" onClick={register} disabled={busy||!ageConfirmed}>Create {accountType==='writer'?'Writer':'Reader'} account <ArrowRight size={16}/></button>:<button className="primary" onClick={signIn} disabled={busy}>Sign in <ArrowRight size={16}/></button>}</div>{authMode==='signin'&&<button className="quiet password-reset" onClick={()=>void resetPassword()} disabled={busy}>Forgot your password?</button>}{authMode==='signup'?<p className="auth-switch">Already registered? <button className="auth-inline-link" onClick={()=>setAuthMode('signin')}>Sign in</button></p>:<p className="auth-switch">New to WORDSMITH? <button className="auth-inline-link" onClick={()=>setAuthMode('welcome')}>Create an account</button></p>}{notice&&<p className="notice" role="status">{notice}</p>}<small>Secure sign-in · Your account stays signed in on this device.</small></>}</div></section>}
  </main><footer className="site-footer"><a className="brand" href="#"><span className="brand-mark"><img src="/WORDSMITH%20App%20Icon.png" alt="WORDSMITH emblem"/></span><span>WORDSMITH<small>THE LITERARY HOUSE</small></span></a><nav className="footer-destinations" aria-label="Literary house destinations"><button onClick={()=>navigatePortal('read')}>Read</button><button onPointerEnter={()=>preloadPortal('studio')} onPointerDown={()=>preloadPortal('studio')} onFocus={()=>preloadPortal('studio')} onClick={()=>navigatePortal('studio')}>Write</button><button onClick={()=>navigatePortal('community')}>Community</button><button onClick={()=>navigatePortal('about')}>About</button><button onClick={()=>navigatePortal('terms')}>Terms &amp; Conditions</button></nav><p>A place to read, write and spend time with good stories.</p><small>© {new Date().getFullYear()} Wordsmith. Made for readers and writers.</small></footer>
  {installInviteOpen&&!isInstalled&&uid&&<div className="modal-backdrop install-invite-backdrop" role="dialog" aria-modal="true" aria-labelledby="install-invite-title"><article className="auth-card install-help-card install-invite-card"><div className="install-invite-mark"><img src="/WORDSMITH%20App%20Icon.png" alt=""/></div><div className="eyebrow">WORDSMITH ON YOUR HOME SCREEN</div><h2 id="install-invite-title">Install WORDSMITH</h2><p>Add Wordsmith to your home screen and open it like any other app. No trip to the app store needed.</p><button className="primary install-invite-action" onClick={()=>void installApp()}><Download size={16}/> Install WORDSMITH</button><button className="install-invite-later" onClick={dismissInstallInvite}>Maybe later</button><small className="install-invite-note">Free to install. No Play Store required. Your browser or device will ask you to confirm.</small></article></div>}
  {installHelpOpen&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="install-help-title"><article className="auth-card install-help-card"><div className="eyebrow">WORDSMITH APP</div><h2 id="install-help-title">Install WORDSMITH</h2><p>Add Wordsmith to your home screen for quick access.</p>{(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))?(/CriOS/i.test(navigator.userAgent)?<><b>iPhone and iPad · Chrome</b><ol><li>Stay in Chrome and open WORDSMITH.</li><li>Tap the Share icon beside the address bar.</li><li>Choose <b>Add to Home Screen</b>. If it is missing, scroll through the share actions or enable it under Edit Actions.</li><li>Confirm the name and tap <b>Add</b>. Open WORDSMITH from the new Home Screen icon.</li></ol><small>Chrome on iPhone supports this flow on iOS 16.4 and later. You do not need to switch to Safari.</small></>:<><b>iPhone and iPad</b><ol><li>In your current browser, tap its Share button.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Confirm the name and tap <b>Add</b>. Open WORDSMITH from the new Home Screen icon.</li></ol><small>If your browser does not offer Add to Home Screen, update iOS and the browser. Safari is a fallback, not a requirement for current Chrome.</small></>):/Android/i.test(navigator.userAgent)?<><b>Android</b><ol><li>Open WORDSMITH in Chrome or another supported browser.</li><li>Open the browser menu.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li></ol></>:<><b>Computer and other devices</b><ol><li>Open your browser menu.</li><li>Choose <b>Install WORDSMITH</b>, <b>Install app</b> or <b>Create shortcut</b>, if offered.</li><li>If installation is unavailable, WORDSMITH still works in your browser.</li></ol></>}<button className="primary" onClick={()=>setInstallHelpOpen(false)}>Got it</button></article></div>}
  {recoveryMode&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reset-title"><article className="auth-card reset-card"><div className="eyebrow">ACCOUNT SECURITY</div><h2 id="reset-title">Choose a new password</h2><p>Set a new password for your Wordsmith account.</p><label>New password<input type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 8 characters"/></label><label>Confirm new password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Enter it again"/></label>{notice&&<p className="notice" role="status">{notice}</p>}<button className="primary" onClick={updatePassword} disabled={busy}>Update password</button></article></div>}
  {editor&&<div className="modal-backdrop editor-backdrop" onClick={()=>!busy&&setEditor(null)}><article className="editor-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setEditor(null)} disabled={busy}><X/></button><div className="eyebrow"><PenLine size={14}/> WRITER'S ROOM</div><h2>{editorId?(editor.status==='published'?'Edit published work':'Edit manuscript'):'Create a manuscript'}</h2><p className="muted">{editor.status==='published'?'You are editing the live edition. Saving changes updates the public library immediately, and the previous version is retained.':'Your work is private until you submit it and an editor publishes it.'}</p><div className="editor-fields"><label>Title<input value={editor.title??''} maxLength={160} onChange={e=>setEditor(s=>({...s,title:e.target.value}))} placeholder="Give your work a title"/></label><div className="two-fields"><div className="two-fields"><div className="form-choice-block"><span className="form-choice-label">Literary form</span><div className="form-choice-row">{Object.keys(FORM_GENRES).map(form=><button type="button" key={form} className={categoryForm(editor.category??'Short story')===form?'form-choice active':'form-choice'} onClick={()=>setEditor(s=>({...s,category:FORM_GENRES[form][0].value}))}>{form}</button>)}</div></div><div className="form-choice-block"><span className="form-choice-label">Genre</span><div className="form-choice-row">{FORM_GENRES[categoryForm(editor.category??'Short story')].map(g=><button type="button" key={g.value} className={(editor.category??'Short story')===g.value?'form-choice active':'form-choice'} onClick={()=>setEditor(s=>({...s,category:g.value}))}>{g.label}</button>)}</div></div></div><label>Author name<input value={editor.author??''} onChange={e=>setEditor(s=>({...s,author:e.target.value}))}/></label><small className="category-help">Choose a literary form first. Its relevant genres will then appear in the second selector.</small></div><label>Short description<textarea rows={2} maxLength={600} value={editor.summary??''} onChange={e=>setEditor(s=>({...s,summary:e.target.value}))} placeholder="A short introduction for readers"/></label><section className="serial-publishing-panel"><div className="eyebrow">OPTIONAL · SERIAL PUBLISHING</div><h3>Publish this as an instalment</h3><p>Each instalment is submitted and reviewed on its own. Readers will see the series status and links to the other published parts.</p><label>Existing series<select value={editor.series_id??''} onChange={e=>setEditor(s=>({...s,series_id:e.target.value||null,series_new_title:''}))}><option value="">Standalone work / new series below</option>{mySeries.map(series=><option key={series.id} value={series.id}>{series.title} · {series.status==='completed'?'Completed':'Ongoing'}</option>)}</select></label><label>Or create a new series<input value={editor.series_new_title??''} onChange={e=>setEditor(s=>({...s,series_new_title:e.target.value,series_id:null}))} maxLength={160} placeholder="Enter the series title"/></label><div className="two-fields"><label>Instalment number<input type="number" min="1" step="1" value={editor.part_number??1} onChange={e=>setEditor(s=>({...s,part_number:Number(e.target.value)}))}/></label><label>Series status<select value={editor.series_status??'ongoing'} onChange={e=>setEditor(s=>({...s,series_status:e.target.value as 'ongoing'|'completed'}))}><option value="ongoing">Ongoing · To be continued</option><option value="completed">Completed series</option></select></label></div><small>Choose an existing series or create one. Mark it completed only when the final instalment is ready. This status updates across all its published parts.</small></section><label className="upload-label"><ImageIcon size={16}/> Cover / theme image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCoverFile(e.target.files?.[0]??null)}/><small>{coverFile?coverFile.name:(editor.cover?'A cover is already attached. Choose a file to replace it.':'JPG, PNG or WebP. Converted to JPEG for storage.')}</small></label><label className="upload-label"><FileText size={16}/> Import a PDF manuscript<input type="file" accept="application/pdf,.pdf" onChange={importPdf}/><small>{pdfFile?pdfFile.name:'Text-based PDFs up to 25 MB. Text is extracted into the editor; scanned PDFs need OCR.'}</small></label><label className="upload-label"><FileText size={16}/> Import a Word document<input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={importDocx}/><small>DOCX up to 20 MB. Text and paragraph breaks are extracted; complex formatting and images are not retained.</small></label><div className="manuscript-format-toolbar" role="toolbar" aria-label="Manuscript formatting"><span>Text formatting</span><button type="button" onClick={()=>wrapManuscriptSelection('*')} title="Italicise selected text"><em>I</em> Italic</button><small>Select text, then apply italics. Parenthetical stage directions are italicised automatically in the play reader.</small></div><label>Manuscript<textarea ref={manuscriptRef} className="manuscript-input" rows={14} value={editor.body??''} onChange={e=>setEditor(s=>({...s,body:e.target.value}))} placeholder={'Write or paste your manuscript here.\n\nLine breaks and stanza spacing are preserved.'}/></label><div className="format-hint">Formatting note: line breaks and blank lines are preserved, making this suitable for verse, dialogue and prose. Use DOCX import for text extraction or export a formatted Word copy. Review layout and line breaks before submitting.</div></div>{notice&&<p className="notice">{notice}</p>}<div className="editor-actions"><button className="quiet" onClick={exportDocx} disabled={exportingDocx||!editor.body?.trim()}><Download size={15}/> {exportingDocx?'Preparing Word…':'Export DOCX'}</button><button className="quiet" onClick={()=>saveWork(false)} disabled={busy}><Save size={15}/> {editor.status==='published'?'Save changes':'Save draft'}</button>{editor.status!=='published'&&<button className="primary" onClick={()=>saveWork(true)} disabled={busy}><Send size={15}/> Submit for review</button>}</div></article></div>}
  {selected&&<div className={`reader-page theme-${readerTheme}`} ref={readerContainer} onScroll={handleReaderScroll} onPointerDown={()=>{lastReaderInteractionRef.current=Date.now();}} onKeyDown={()=>{lastReaderInteractionRef.current=Date.now();}}>
    <div className="reader-progress-track"><span style={{width:`${readerProgress}%`}}/></div>
    <header className="reader-toolbar"><button className="reader-back" onClick={closeReader} aria-label="Back to library">← <span>Library</span></button><div className="reader-toolbar-actions"><span className="reader-progress-label">{Math.round(readerProgress)}% read</span><span className={isOnline?'reader-network-status online':'reader-network-status offline'}>{isOnline?'Online':offlineSaved?'Offline · saved':'Offline · not saved'}</span><button className={readerControlsOpen?'reader-settings-toggle active':'reader-settings-toggle'} onClick={()=>setReaderControlsOpen(open=>!open)} aria-expanded={readerControlsOpen} aria-controls="reader-controls-panel" aria-label="Open reading settings"><span className="reader-settings-glyph">Aa</span><span>Reading settings</span><Settings2 size={15}/></button></div>{readerControlsOpen&&<div className="reader-controls-panel" id="reader-controls-panel" aria-label="Reading settings"><div className="reader-control-row"><span className="reader-control-label">Page colour</span><div className="reader-theme-switch" aria-label="Reading theme"><button className={readerTheme==='light'?'active':''} onClick={()=>setReaderTheme('light')}>Light</button><button className={readerTheme==='sepia'?'active':''} onClick={()=>setReaderTheme('sepia')}>Sepia</button><button className={readerTheme==='dark'?'active':''} onClick={()=>setReaderTheme('dark')}>Dark</button></div></div><div className="reader-control-row"><span className="reader-control-label">Text size</span><div className="reader-size"><button onClick={()=>setReaderFontSize(v=>Math.max(14,v-1))} aria-label="Decrease text size">A−</button><span>{readerFontSize}px</span><button onClick={()=>setReaderFontSize(v=>Math.min(28,v+1))} aria-label="Increase text size">A+</button></div></div><div className="reader-control-actions"><button className="reader-share" onClick={shareWork}><Share2 size={14}/> Share</button><button className={isBookmarked?'reader-bookmark active':'reader-bookmark'} onClick={toggleBookmark}>{isBookmarked?'Saved':'☆ Save'}</button><button className={offlineSaved?'reader-offline active':'reader-offline'} onClick={toggleOfflineSave} disabled={offlineSaving}><Download size={14}/>{offlineSaving?'Saving…':offlineSaved?'Saved offline':'Save offline'}</button></div></div>}</header>
    {offlineMessage&&<div className="reader-offline-message" role="status">{offlineMessage}</div>}
    <article className={`reader-document reader-${categoryForm(selected.category).toLowerCase().replace(/[^a-z0-9]+/g,'-')} reader-${selected.category.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`}>
      {selected.cover&&<img className="reader-cover" src={selected.cover} alt={selected.title}/>}
      <div className="reader-kicker">{selected.category} <span>·</span> WORDSMITH LIBRARY</div>
      <h1>{selected.title}</h1><p className="reader-byline">by <button type="button" className="reader-author-link" onClick={()=>setSelectedAuthor(selected.author)}>{selected.author} <span>View author page ↗</span></button></p>
      <p className="reader-publication">Published {new Date(selected.published_at).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})}</p>{selected.series_id&&<section className="reader-series-panel" aria-label="Serial work status"><div className="reader-series-heading"><div><span className={selected.series_status==='completed'?'series-status complete':'series-status ongoing'}>{selected.series_status==='completed'?'SERIES COMPLETE':'ONGOING · TO BE CONTINUED'}</span><h2>{selected.series_title}</h2><p>Part {selected.part_number??'—'} · {selected.series_status==='completed'?'The complete series':'More instalments are coming'}</p></div></div>{seriesParts.length>0&&<div className="reader-series-parts"><span>READ THE SERIES</span><ol>{seriesParts.map(part=><li key={part.work_id}><button type="button" className={part.work_id===selected.work_id?'current':''} aria-current={part.work_id===selected.work_id?'page':undefined} onClick={()=>openSeriesPart(part.work_id)}>Part {part.part_number}: {part.title}</button></li>)}</ol></div>}</section>}
      {selected.summary&&<p className="reader-deck">{selected.summary}</p>}
      <div className={categoryForm(selected.category)==='Plays'?'reader-body play-reader-body':'reader-body'} style={{fontSize:`${readerFontSize}px`}}>{categoryForm(selected.category)==='Plays'?renderPlayScript(selected.body):categoryForm(selected.category)==='Stories'?renderStoryText(selected.body):selected.body}</div>
      {user&&<section className="reader-annotations"><div className="reader-annotations-head"><div><h3>My reading notes</h3><p>Save passages and private reflections. Only quotes you explicitly share appear on the public Quote Wall; private notes stay private.</p></div><button className="quiet" onClick={captureSelection}>＋ Highlight selection</button></div>{annotationQuote&&<div className="annotation-compose"><blockquote>{annotationQuote}</blockquote><textarea rows={2} value={annotationNote} onChange={e=>setAnnotationNote(e.target.value)} placeholder="Add a private note (optional)"/><button className="primary" onClick={saveAnnotation}>Save passage</button><button className="quiet" onClick={()=>setAnnotationQuote('')}>Cancel</button></div>}{annotations.length?<div className="annotation-list">{annotations.map(a=><article key={a.id}><blockquote>{a.quote}</blockquote>{a.note&&<p>{a.note}</p>}<small>{new Date(a.created_at).toLocaleDateString()}</small><div className="annotation-actions"><button className="quiet" onClick={()=>toggleAnnotationShare(a)}>{a.shared?'Remove from Quote Wall':'Share to Quote Wall'}</button><button className="quiet" onClick={()=>deleteAnnotation(a.id)}>Remove</button></div></article>)}</div>:<p className="comment-empty">No saved passages yet. Select a line or paragraph and add it to your notes.</p>}</section>}
      <div className="reader-endnote"><span>{selected.series_id?'END OF INSTALMENT':'END OF WORK'}</span><span>{Math.round(readerProgress)}% read</span></div>
      <section className="reader-comments"><h3>Reader notes</h3><p>Thoughtful responses help writers and readers meet.</p>{user?<div className="comment-compose"><textarea rows={3} maxLength={1500} value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Share a thoughtful response…"/><button className="primary" onClick={addComment} disabled={busy||!commentDraft.trim()}>Post comment</button></div>:<p><a href="#account" onClick={closeReader}>Sign in</a> to join the conversation.</p>}{commentsLoading?<small>Loading comments…</small>:comments.length?<div className="comment-list">{comments.map(c=><article className="reader-comment" key={c.id}><div><strong>{c.name}</strong><small>{new Date(c.created_at).toLocaleDateString()}</small></div><p>{c.body}</p></article>)}</div>:<div className="comment-empty">No comments yet. Let this be the first thoughtful response.</div>}</section>
    </article>
  </div>}

  {selectedAuthor&&<Suspense fallback={<div className="author-profile-backdrop"><div className="author-profile-panel" role="status">Opening author page…</div></div>}><AuthorProfile authorName={selectedAuthor} userId={uid} onClose={()=>setSelectedAuthor('')} onOpenWork={openAuthorWork} onSignIn={openAuthorSignIn} notify={setNotice}/></Suspense>}
  {deleteConfirmation&&<div className="modal-backdrop wordsmith-confirm-backdrop" role="presentation" onClick={()=>setDeleteConfirmation(null)}><section className="wordsmith-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wordsmith-confirm-title" aria-describedby="wordsmith-confirm-description" onClick={event=>event.stopPropagation()}><div className="wordsmith-confirm-brand"><span className="wordsmith-confirm-mark"><img src="/WORDSMITH%20App%20Icon.png" alt=""/></span><span>WORDSMITH<small>THE LITERARY HOUSE</small></span></div><div className="wordsmith-confirm-kicker">CONFIRM YOUR ACTION</div><h2 id="wordsmith-confirm-title">{deleteConfirmation.status==='published'?'Remove this published work?':'Delete this manuscript?'}</h2><p className="wordsmith-confirm-work-title">“{deleteConfirmation.title}”</p><p id="wordsmith-confirm-description">{deleteConfirmation.status==='published'?'This permanently removes the public edition and its reading-page comments, bookmarks, annotations and progress, together with its manuscript and submission history. Community posts and messages remain, but their work link is cleared.':'This permanently removes the manuscript, its revision history and submission passport, plus any linked Beta Reading rounds, invitations, comments, feedback and progress.'}</p><p className="wordsmith-confirm-warning">This action cannot be undone.</p><div className="wordsmith-confirm-actions"><button type="button" className="wordsmith-confirm-cancel" onClick={()=>setDeleteConfirmation(null)}>Keep this work</button><button type="button" className="wordsmith-confirm-delete" onClick={()=>void confirmDeleteManuscript()}>Delete permanently</button></div></section></div>}{notice&&!editor&&user&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
 </div>;
}
