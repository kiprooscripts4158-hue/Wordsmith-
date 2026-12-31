import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Check, CheckCheck, MessageCircle, MoreHorizontal, Plus, Search, Send, Users, X, Archive, Pin, BellOff, Trash2 } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Props={userId:string|null;client:SupabaseClient|null;onSignIn:()=>void;onUnreadChange?:(count:number)=>void;hidden?:boolean};
type Profile={user_id:string;name:string;photo:string|null;bio?:string};
type Work={work_id:string;title:string;author:string;category:string;cover:string|null;summary?:string};
type Conversation={id:string;kind:'direct'|'group';title:string;description:string;created_by:string;book_work_id:string|null;updated_at:string;people:Profile[];myReadAt:string|null;last?:{body:string;created_at:string;sender_id:string;book_work_id:string|null}};
type Message={id:string;conversation_id:string;sender_id:string;body:string;book_work_id:string|null;created_at:string;edited_at:string|null};
const initials=(s:string)=>s.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
const stamp=(v:string)=>{const d=new Date(v);return d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});};
export default function Messaging({userId,client,onSignIn,onUnreadChange,hidden=false}:Props){
 const [items,setItems]=useState<Conversation[]>([]),[active,setActive]=useState<string|null>(null),[messages,setMessages]=useState<Message[]>([]);
 const [profiles,setProfiles]=useState<Profile[]>([]),[works,setWorks]=useState<Work[]>([]);
 const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[peopleSearch,setPeopleSearch]=useState(''),[bookSearch,setBookSearch]=useState('');
 const [picked,setPicked]=useState<Profile[]>([]),[pickedBook,setPickedBook]=useState<Work|null>(null);
 const [mode,setMode]=useState<'direct'|'group'>('direct'),[groupTitle,setGroupTitle]=useState(''),[groupDescription,setGroupDescription]=useState('');
 const [creating,setCreating]=useState(false),[loading,setLoading]=useState(true),[sending,setSending]=useState(false),[error,setError]=useState(''),[showCreate,setShowCreate]=useState(false),[showBook,setShowBook]=useState(false),[filter,setFilter]=useState<'all'|'groups'|'unread'|'archived'>('all');
 const [deleteConfirmation,setDeleteConfirmation]=useState<{ids:string[];count:number}|null>(null),[deleteBusy,setDeleteBusy]=useState(false);
 const [selectedIds,setSelectedIds]=useState<string[]>([]),[openMenuId,setOpenMenuId]=useState<string|null>(null),[chatPrefs,setChatPrefs]=useState<Record<string,{pinned?:boolean;archived?:boolean;muted?:boolean}>>(()=>{try{const raw=localStorage.getItem('wordsmith-dm-preferences:'+userId);return raw?JSON.parse(raw):{};}catch{return {};}});
 useEffect(()=>{if(userId)try{localStorage.setItem('wordsmith-dm-preferences:'+userId,JSON.stringify(chatPrefs));}catch{}},[chatPrefs,userId]);
 const isUnread=(c:Conversation)=>!!(c.last&&c.last.sender_id!==userId&&(!c.myReadAt||new Date(c.last.created_at)>new Date(c.myReadAt)));
 const toggleSelected=(id:string)=>setSelectedIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const applyToSelection=async(action:'archive'|'pin'|'mute'|'read'|'unread'|'delete',targetIds=selectedIds)=>{
  const ids=[...targetIds];if(!ids.length)return;
  if(action==='delete'){setDeleteConfirmation({ids,count:ids.length});return;}
  if(action==='read'||action==='unread'){
   if(!client||!userId)return;
   const stampValue=action==='read'?new Date().toISOString():null;
   for(const id of ids){const {error:e}=await client.from('dm_participants').update({last_read_at:stampValue}).eq('conversation_id',id).eq('user_id',userId);if(e){setError(e.message);return;}}
   const updated=items.map(c=>ids.includes(c.id)?{...c,myReadAt:stampValue}:c);
   setItems(updated);onUnreadChange?.(updated.filter(isUnread).length);
  }else{
   const key=action==='archive'?'archived':action==='pin'?'pinned':'muted';
   setChatPrefs(old=>{const next={...old};ids.forEach(id=>{next[id]={...next[id],[key]:!ids.every(x=>old[x]?.[key])};});return next;});
  }
  setSelectedIds([]);
 };
 async function confirmDeleteConversations(){
  if(!client||!userId||!deleteConfirmation||deleteBusy)return;
  const pending=deleteConfirmation;setDeleteBusy(true);
  try{
   for(const id of pending.ids){const {error:e}=await client.from('dm_participants').delete().eq('conversation_id',id).eq('user_id',userId);if(e)throw e;}
   const remaining=items.filter(c=>!pending.ids.includes(c.id));
   setItems(remaining);onUnreadChange?.(remaining.filter(isUnread).length);
   if(active&&pending.ids.includes(active)){setActive(null);setMessages([]);}
   setSelectedIds(old=>old.filter(id=>!pending.ids.includes(id)));
   setDeleteConfirmation(null);
  }catch(error){setError(error instanceof Error?error.message:'Could not remove conversations from your inbox.');}
  finally{setDeleteBusy(false);}
 }
 const selected=items.find(x=>x.id===active)??null;
 const loadInbox=useCallback(async()=>{
  if(!client||!userId){setItems([]);onUnreadChange?.(0);setLoading(false);return;}
  setLoading(true);setError('');
  try{
   const {data:members,error:memberError}=await client.from('dm_participants').select('conversation_id').eq('user_id',userId);
   if(memberError)throw memberError;
   const ids=(members??[]).map((x:any)=>x.conversation_id);
   if(!ids.length){setItems([]);onUnreadChange?.(0);setLoading(false);return;}
   const [{data:convs,error:convError},{data:allMembers,error:peopleError},{data:recent,error:msgError}]=await Promise.all([
    client.from('dm_conversations').select('*').in('id',ids).order('updated_at',{ascending:false}),
    client.from('dm_participants').select('conversation_id,user_id,role,last_read_at').in('conversation_id',ids),
    client.from('dm_messages').select('conversation_id,body,created_at,sender_id,book_work_id').in('conversation_id',ids).order('created_at',{ascending:false}).limit(200)
   ]);
   if(convError)throw convError;if(peopleError)throw peopleError;if(msgError)throw msgError;
   const userIds=[...new Set((allMembers??[]).map((x:any)=>x.user_id))];
   const {data:people,error:profileError}=await client.from('profiles').select('user_id,name,photo,bio').in('user_id',userIds);
   if(profileError)throw profileError;
   const profileMap=new Map((people??[]).map((p:any)=>[p.user_id,p]));
   const mapped=(convs??[]).map((c:any)=>({...c,people:(allMembers??[]).filter((m:any)=>m.conversation_id===c.id).map((m:any)=>profileMap.get(m.user_id)).filter(Boolean),myReadAt:(allMembers??[]).find((m:any)=>m.conversation_id===c.id&&m.user_id===userId)?.last_read_at??null,last:(recent??[]).find((m:any)=>m.conversation_id===c.id)})) as Conversation[];
   setItems(mapped);
   onUnreadChange?.(mapped.filter(isUnread).length);
  }catch(e){setError(e instanceof Error?e.message:'Your conversations could not be loaded. Try again.');}
  finally{setLoading(false);}
 },[client,userId,onUnreadChange]);
 useEffect(()=>{void loadInbox();},[loadInbox]);
 useEffect(()=>{
  if(!client||!userId)return;
  const channel=client.channel('wordsmith-inbox-'+userId)
   .on('postgres_changes',{event:'*',schema:'public',table:'dm_messages'},()=>{void loadInbox();})
   .on('postgres_changes',{event:'*',schema:'public',table:'dm_participants',filter:'user_id=eq.'+userId},()=>{void loadInbox();})
   .subscribe();
  return()=>{void client.removeChannel(channel);};
 },[client,userId,loadInbox]);
 useEffect(()=>{
  if(!client||!active||hidden)return;
  const channel=client.channel('wordsmith-chat-'+active).on('postgres_changes',{event:'*',schema:'public',table:'dm_messages',filter:'conversation_id=eq.'+active},()=>{void loadMessages(active);void loadInbox();}).subscribe();
  return()=>{void client.removeChannel(channel);};
 },[client,active,loadInbox,hidden]);
 const loadMessages=useCallback(async(id:string)=>{
  if(!client)return;
  const {data,error}=await client.from('dm_messages').select('*').eq('conversation_id',id).order('created_at',{ascending:true}).limit(300);
  if(error){setError(error.message);return;}setMessages((data??[]) as Message[]);
  if(userId){await client.from('dm_participants').update({last_read_at:new Date().toISOString()}).eq('conversation_id',id).eq('user_id',userId);void loadInbox();}
 },[client,userId,loadInbox]);
 useEffect(()=>{if(active&&!hidden)void loadMessages(active);else setMessages([]);},[active,loadMessages,hidden]);
 useEffect(()=>{
  if(!client||!peopleSearch.trim()||peopleSearch.trim().length<2){setProfiles([]);return;}
  let live=true;const timer=window.setTimeout(async()=>{const {data}=await client.from('profiles').select('user_id,name,photo,bio').ilike('name','%'+peopleSearch.trim()+'%').neq('user_id',userId??'').limit(12);if(live)setProfiles((data??[]) as Profile[]);},250);
  return()=>{live=false;window.clearTimeout(timer);};
 },[client,peopleSearch,userId]);
 useEffect(()=>{
  if(!client||!bookSearch.trim()||bookSearch.trim().length<2){setWorks([]);return;}
  let live=true;const timer=window.setTimeout(async()=>{const {data}=await client.from('published_works').select('work_id,title,author,category,cover,summary').ilike('title','%'+bookSearch.trim()+'%').limit(8);if(live)setWorks((data??[]) as Work[]);},250);
  return()=>{live=false;window.clearTimeout(timer);};
 },[client,bookSearch]);
 const visible=useMemo(()=>items.filter(c=>{const pref=chatPrefs[c.id]??{};const ok=filter==='archived'?!!pref.archived:!pref.archived&&(filter==='all'||(filter==='groups'?c.kind==='group':filter==='unread'?isUnread(c):true));return ok&&(!search.trim()||[c.title,...c.people.map(p=>p.name),c.last?.body??''].join(' ').toLowerCase().includes(search.toLowerCase()));}).sort((a,b)=>Number(!!chatPrefs[b.id]?.pinned)-Number(!!chatPrefs[a.id]?.pinned)||new Date(b.updated_at).getTime()-new Date(a.updated_at).getTime()),[items,filter,search,chatPrefs]);
 const titleOf=(c:Conversation)=>c.kind==='group'?c.title:(c.people.find(p=>p.user_id!==userId)?.name??'Wordsmith member');
 const createConversation=async()=>{
  if(!client||!userId||!picked.length)return;
  if(mode==='group'&&!groupTitle.trim()){setError('Give your group a name first.');return;}
  setCreating(true);setError('');
  try{
   const conversationId=crypto.randomUUID();
   const {error:conversationError}=await client.from('dm_conversations').insert({id:conversationId,kind:mode,title:mode==='group'?groupTitle.trim():'',description:mode==='group'?groupDescription.trim():'',created_by:userId});
   if(conversationError)throw conversationError;
   const participants=[{conversation_id:conversationId,user_id:userId,role:'owner'},...picked.map(p=>({conversation_id:conversationId,user_id:p.user_id,role:'member'}))];
   const {error:participantsError}=await client.from('dm_participants').insert(participants);
   if(participantsError){throw participantsError;}
   setShowCreate(false);setPicked([]);setGroupTitle('');setGroupDescription('');setPeopleSearch('');await loadInbox();setActive(conversationId);
  }catch(e){setError(e instanceof Error?e.message:'We could not start that conversation. Try again.');}
  finally{setCreating(false);}
 };
 const sendMessage=async()=>{
  if(!client||!userId||!active||(!draft.trim()&&!pickedBook)||sending)return;
  setSending(true);setError('');
  const payload={conversation_id:active,sender_id:userId,body:draft.trim(),book_work_id:pickedBook?.work_id??null};
  const {data,error:sendError}=await client.from('dm_messages').insert(payload).select('*').single();
  if(sendError)setError(sendError.message);else{setMessages(old=>[...old,data as Message]);setDraft('');setPickedBook(null);await client.from('dm_conversations').update({updated_at:new Date().toISOString()}).eq('id',active);await loadInbox();}
  setSending(false);
 };
 if(!userId)return <section className={'dm-gate '+(hidden?'dm-app-hidden':'')}><div className="dm-gate-mark"><MessageCircle size={28}/></div><span className="dm-kicker">WORDSMITH · PRIVATE MESSAGES</span><h1>A good conversation<br/><i>starts somewhere.</i></h1><p>Sign in to talk with other writers and readers, start a group or share a book.</p><button className="dm-primary" onClick={onSignIn}>Sign in to continue</button></section>;
 return <div className={'dm-app '+(hidden?'dm-app-hidden':'')}>
  <aside className={'dm-sidebar '+(active?'dm-mobile-hide':'')}>
   <header className="dm-side-head"><div><span className="dm-kicker">WORDSMITH</span><h1>Messages</h1></div><button className="dm-icon-btn" onClick={()=>{setMode('direct');setPicked([]);setShowCreate(true);}} aria-label="New conversation"><Plus/></button></header>
   <div className="dm-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a conversation"/></div>
   <div className="dm-filters dm-management-filters"><button className={filter==='all'?'on':''} onClick={()=>setFilter('all')}>All</button><button className={filter==='unread'?'on':''} onClick={()=>setFilter('unread')}>Unread</button><button className={filter==='groups'?'on':''} onClick={()=>setFilter('groups')}>Groups</button><button className={filter==='archived'?'on':''} onClick={()=>setFilter('archived')}>Archived</button><button className="dm-select-toggle" onClick={()=>selectedIds.length?setSelectedIds([]):setSelectedIds(visible.map(c=>c.id))}>{selectedIds.length?'Cancel':'Select'}</button></div>
   {selectedIds.length>0&&<div className="dm-bulk-toolbar"><span>{selectedIds.length} selected</span><button title="Archive / restore" onClick={()=>void applyToSelection('archive')}><Archive size={16}/></button><button title="Pin / unpin" onClick={()=>void applyToSelection('pin')}><Pin size={16}/></button><button title="Mute / unmute" onClick={()=>void applyToSelection('mute')}><BellOff size={16}/></button><button title="Mark read" onClick={()=>void applyToSelection('read')}><CheckCheck size={16}/></button><button title="Mark unread" onClick={()=>void applyToSelection('unread')}><MessageCircle size={16}/></button><button className="danger" title="Delete from your inbox" onClick={()=>void applyToSelection('delete')}><Trash2 size={16}/></button></div>}
   <div className="dm-list">{loading?<div className="dm-empty">Loading your conversations…</div>:visible.length?visible.map(c=><div key={c.id} className={'dm-thread-wrap '+(selectedIds.includes(c.id)?'chosen':'')}><button className={'dm-thread '+(active===c.id?'active':'')+(isUnread(c)?' unread':'')} onContextMenu={e=>{e.preventDefault();toggleSelected(c.id);}} onTouchStart={()=>{(window as any).__dmLongPressed=false;(window as any).__dmHold=setTimeout(()=>{(window as any).__dmLongPressed=true;toggleSelected(c.id);},550);}} onTouchEnd={()=>clearTimeout((window as any).__dmHold)} onTouchMove={()=>clearTimeout((window as any).__dmHold)} onClick={()=>{if((window as any).__dmLongPressed){(window as any).__dmLongPressed=false;return;}selectedIds.length?toggleSelected(c.id):setActive(c.id);}}><span className="dm-avatar">{selectedIds.includes(c.id)?<Check size={18}/>:c.kind==='group'?<Users size={18}/>:initials(titleOf(c))}</span><span className="dm-thread-copy"><strong>{titleOf(c)}</strong><small>{c.last?.body||(c.book_work_id?'A book was shared':'Start the conversation')}</small></span><span className="dm-thread-meta">{chatPrefs[c.id]?.pinned&&<Pin size={12} />}{chatPrefs[c.id]?.muted&&<BellOff size={12} />}{isUnread(c)&&<i/>}<time>{c.last?stamp(c.last.created_at):''}</time></span></button><button className="dm-thread-menu" type="button" title="Conversation options" aria-label={'Options for '+titleOf(c)} aria-expanded={openMenuId===c.id} onClick={event=>{event.stopPropagation();setOpenMenuId(current=>current===c.id?null:c.id);}}><MoreHorizontal size={18}/></button>{openMenuId===c.id&&<div className="dm-thread-actions-menu" role="menu" aria-label={'Actions for '+titleOf(c)}><button role="menuitem" onClick={()=>{setOpenMenuId(null);void applyToSelection('archive',[c.id]);}}><Archive size={15}/>{chatPrefs[c.id]?.archived?'Restore from archive':'Archive chat'}</button><button role="menuitem" onClick={()=>{setOpenMenuId(null);void applyToSelection('pin',[c.id]);}}><Pin size={15}/>{chatPrefs[c.id]?.pinned?'Unpin chat':'Pin chat'}</button><button role="menuitem" onClick={()=>{setOpenMenuId(null);void applyToSelection('mute',[c.id]);}}><BellOff size={15}/>{chatPrefs[c.id]?.muted?'Unmute chat':'Mute chat'}</button><button role="menuitem" onClick={()=>{setOpenMenuId(null);void applyToSelection(isUnread(c)?'read':'unread',[c.id]);}}>{isUnread(c)?<CheckCheck size={15}/>:<MessageCircle size={15}/>}Mark {isUnread(c)?'read':'unread'}</button><button className="danger" role="menuitem" onClick={()=>{setOpenMenuId(null);void applyToSelection('delete',[c.id]);}}><Trash2 size={15}/>Delete chat</button></div>}</div>):<div className="dm-empty"><MessageCircle size={25}/><strong>No conversations yet.</strong><span>Message someone or start a reading group.</span><button onClick={()=>{setMode('direct');setShowCreate(true);}}>Start a message</button></div>}</div>
   <footer className="dm-side-foot"><span><span className="dm-online-dot"/> Private space</span><button onClick={()=>{setMode("group");setPicked([]);setShowCreate(true);}}><Users size={15}/> Create a group</button></footer>
  </aside>
  <section className={'dm-chat '+(!active?'dm-mobile-hide':'')}>
   {selected?<><header className="dm-chat-head"><button className="dm-back" onClick={()=>setActive(null)}><ArrowLeft/></button><span className="dm-avatar">{selected.kind==='group'?<Users size={18}/>:initials(titleOf(selected))}</span><div><strong>{titleOf(selected)}</strong><small>{selected.kind==='group'?selected.people.length+' members':'Just between you'}</small></div><button className="dm-icon-btn" aria-label="Conversation options"><MoreHorizontal/></button></header>
    <div className="dm-book-banner">{selected.book_work_id?<span><BookOpen size={15}/> A conversation about a Wordsmith book</span>:selected.kind==="group"&&selected.description?<span><Users size={15}/> {selected.description}</span>:<span><MessageCircle size={15}/> A space to talk about books and ideas</span>}</div>
    <div className="dm-messages">{messages.map(m=><article key={m.id} className={'dm-bubble-row '+(m.sender_id===userId?'mine':'')}><div className="dm-bubble">{m.body&&<p>{m.body}</p>}{m.book_work_id&&<BookAttachment id={m.book_work_id} client={client}/>}<time>{stamp(m.created_at)} {m.sender_id===userId&&<CheckCheck size={13}/>}</time></div></article>)}</div>
    {pickedBook&&<div className="dm-selected-book"><BookOpen size={16}/><span>{pickedBook.title}</span><button onClick={()=>setPickedBook(null)}><X size={15}/></button></div>}
    <div className="dm-composer"><button className="dm-attach" onClick={()=>setShowBook(v=>!v)} title="Attach a WORDSMITH book"><BookOpen/></button><textarea value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void sendMessage();}}} rows={1} placeholder="Write a message…"/><button className="dm-send" onClick={()=>void sendMessage()} disabled={sending||(!draft.trim()&&!pickedBook)}><Send size={17}/></button></div>
    {showBook&&<div className="dm-book-picker"><div><strong>Share a published book</strong><button onClick={()=>setShowBook(false)}><X size={16}/></button></div><input value={bookSearch} onChange={e=>setBookSearch(e.target.value)} placeholder="Search the WORDSMITH library"/>{works.map(w=><button key={w.work_id} onClick={()=>{setPickedBook(w);setShowBook(false);setBookSearch('');}}><BookOpen size={16}/><span><strong>{w.title}</strong><small>{w.author} · {w.category}</small></span></button>)}</div>}
   </>:<div className="dm-welcome"><div className="dm-orbit"><MessageCircle size={30}/></div><span className="dm-kicker">THE COMMON ROOM, MADE PRIVATE</span><h2>Some conversations<br/><i>are worth having.</i></h2><p>Open a conversation, invite another reader or bring a few people together around a book.</p><button className="dm-primary" onClick={()=>{setMode('direct');setShowCreate(true);}}>New conversation <ArrowLeft size={15}/></button></div>}
  </section>
  {showCreate&&<div className="dm-modal-backdrop" onClick={()=>setShowCreate(false)}><section className="dm-create-modal" onClick={e=>e.stopPropagation()}><button className="dm-modal-close" onClick={()=>setShowCreate(false)}><X/></button><span className="dm-kicker">START A CONVERSATION</span><h2>{mode==='group'?'Create a reading group':'New conversation'}</h2><div className="dm-mode-switch"><button className={mode==='direct'?'on':''} onClick={()=>{setMode('direct');setPicked([]);}}>One to one</button><button className={mode==='group'?'on':''} onClick={()=>{setMode('group');setPicked([]);}}>Group chat</button></div>{mode==='group'&&<><label>Group name<input value={groupTitle} onChange={e=>setGroupTitle(e.target.value)} placeholder="e.g. The Novel Society"/></label><label>What is this group about?<textarea value={groupDescription} onChange={e=>setGroupDescription(e.target.value)} placeholder="A place to discuss books, ideas and stories…"/></label></>}<label>Find Wordsmith members<input value={peopleSearch} onChange={e=>setPeopleSearch(e.target.value)} placeholder="Search by member name"/></label><div className="dm-member-results">{profiles.map(p=><button key={p.user_id} onClick={()=>setPicked(old=>old.some(x=>x.user_id===p.user_id)?old.filter(x=>x.user_id!==p.user_id):mode==='direct'?[p]:[...old,p])}><span className="dm-avatar">{p.photo?<img src={p.photo} alt=""/>:initials(p.name)}</span><span><strong>{p.name}</strong><small>{p.bio||'Wordsmith member'}</small></span>{picked.some(x=>x.user_id===p.user_id)&&<Check size={17}/>}</button>)}</div>{picked.length>0&&<p className="dm-picked-count">{picked.length} member{picked.length===1?'':'s'} selected</p>}{error&&<p className="dm-error">{error}</p>}<button className="dm-primary dm-create-submit" onClick={()=>void createConversation()} disabled={creating||!picked.length||(mode==='group'&&!groupTitle.trim())}>{creating?'Creating…':mode==='group'?'Create group':'Start conversation'}</button></section></div>}
  {deleteConfirmation&&<div className="wordsmith-confirm-backdrop" role="presentation"><section className="wordsmith-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="messages-delete-title" aria-describedby="messages-delete-description"><div className="wordsmith-confirm-brand"><span className="wordsmith-confirm-mark">W</span><span>WORDSMITH<small>PRIVATE MESSAGES</small></span></div><span className="wordsmith-confirm-kicker">PLEASE CONFIRM</span><h2 id="messages-delete-title">Remove these conversations?</h2><p id="messages-delete-description">{deleteConfirmation.count} conversation{deleteConfirmation.count===1?'':'s'} will be removed from your inbox only. Messages remain available to the other participants.</p><div className="wordsmith-confirm-actions"><button type="button" className="wordsmith-confirm-cancel" disabled={deleteBusy} onClick={()=>setDeleteConfirmation(null)}>Keep conversations</button><button type="button" className="wordsmith-confirm-delete" disabled={deleteBusy} onClick={()=>void confirmDeleteConversations()}>{deleteBusy?'Removing…':'Remove from inbox'}</button></div></section></div>}
  {error&&!showCreate&&<div className="dm-error-toast">{error}<button onClick={()=>setError('')}><X size={14}/></button></div>}
 </div>;
}
function BookAttachment({id,client}:{id:string;client:SupabaseClient|null}){
 const [work,setWork]=useState<Work|null>(null);
 useEffect(()=>{let live=true;if(client)void client.from('published_works').select('work_id,title,author,category,cover,summary').eq('work_id',id).maybeSingle().then(({data})=>{if(live)setWork(data as Work|null);});return()=>{live=false;};},[client,id]);
 if(!work)return <div className="dm-book-card"><BookOpen size={18}/><span>WORDSMITH book</span></div>;
 return <a className="dm-book-card" href={'/work/'+work.work_id}>{work.cover?<img src={work.cover} alt=""/>:<span className="dm-book-cover"><BookOpen/></span>}<span><strong>{work.title}</strong><small>{work.author} · {work.category}</small></span></a>;
}
