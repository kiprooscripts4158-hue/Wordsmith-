import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, Compass, MessageCircle, PenLine, Search, Send, UserPlus, Users, ArrowLeft, LoaderCircle, Pin, Pencil, Trash2, Check, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import CommunityFeed from './CommunityFeed';
import QuoteWall from './QuoteWall';

type Section='feed'|'discover'|'messages'|'quotes';
type Profile={user_id:string;name:string;bio:string;interests:string;photo:string;show_name:boolean};
type Conversation={id:string;participant_one:string;participant_two:string;last_message_at:string|null;last_message_sender_id:string|null;pinned_message_id:string|null;otherId:string;otherName:string;otherPhoto:string;lastBody:string;unread:boolean};
type Message={id:string;conversation_id:string;sender_id:string;body:string;created_at:string;edited_at?:string|null;deleted_for_everyone_at?:string|null;delivered_at?:string|null;seen_at?:string|null};
const timeLabel=(value:string)=>{const date=new Date(value);const now=Date.now();const diff=Math.max(0,now-date.getTime());if(diff<60000)return 'Just now';if(diff<3600000)return Math.floor(diff/60000)+'m';if(diff<86400000)return Math.floor(diff/3600000)+'h';if(diff<604800000)return Math.floor(diff/86400000)+'d';return date.toLocaleDateString();};
const displayName=(profile:Profile|undefined)=>!profile?'WORDSMITH member':profile.show_name===false?'Reader':profile.name||'WORDSMITH member';

function CommunityDiscover({userId,notify,onMessage,onlineMemberIds}:{userId:string;notify:(message:string)=>void;onMessage:(memberId:string)=>void;onlineMemberIds:string[]}){
 const [profiles,setProfiles]=useState<Profile[]>([]);
 const [following,setFollowing]=useState<string[]>([]);
 const [search,setSearch]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState('');
 const load=useCallback(async()=>{
  if(!supabase)return;
  setLoading(true);
  const [p,f]=await Promise.all([
   supabase.from('profiles').select('user_id,name,bio,interests,photo,show_name').neq('user_id',userId).order('name').limit(100),
   supabase.from('community_follows').select('followed_id').eq('follower_id',userId)
  ]);
  if(p.error||f.error){notify('The member directory could not load: '+(p.error?.message||f.error?.message));setLoading(false);return;}
  setProfiles((p.data??[]) as Profile[]);
  setFollowing((f.data??[]).map(x=>x.followed_id));
  setLoading(false);
 },[userId,notify]);
 useEffect(()=>{void load();},[load]);
 const visible=useMemo(()=>profiles.filter(p=>[displayName(p),p.bio,p.interests].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),[profiles,search]);
 async function toggleFollow(member:Profile){
  if(!supabase)return;
  setBusy(member.user_id);
  const isFollowing=following.includes(member.user_id);
  const result=isFollowing
   ?await supabase.from('community_follows').delete().eq('follower_id',userId).eq('followed_id',member.user_id)
   :await supabase.from('community_follows').insert({follower_id:userId,followed_id:member.user_id});
  if(result.error)notify('That follow action could not be saved: '+result.error.message);
  else setFollowing(old=>isFollowing?old.filter(id=>id!==member.user_id):[...old,member.user_id]);
  setBusy('');
 }
 return <section className="community-discover">
  <div className="community-section-intro"><div><span className="eyebrow">THE PEOPLE BEHIND THE WORDS</span><h3>Find your circle</h3><p>Discover readers and writers, follow the voices you value, and start a private conversation.</p></div><span className="community-count">{profiles.length} members</span></div>
  <label className="community-directory-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search names, biographies or interests"/></label>
  {loading?<div className="community-loading"><span/><span/><span/></div>:visible.length?<div className="community-member-grid">{visible.map(member=><article className="community-member-card" key={member.user_id}>
   <div className="community-member-top">{member.photo?<img src={member.photo} alt=""/>:<span className="community-member-avatar">{displayName(member).slice(0,1).toUpperCase()}</span>}<div><b>{displayName(member)}</b><small className={onlineMemberIds.includes(member.user_id)?'community-presence online':'community-presence'}>{onlineMemberIds.includes(member.user_id)?'Online':'Offline'}</small></div></div>
   {member.bio&&<p>{member.bio}</p>}
   {member.interests&&<small className="community-member-interests">{member.interests}</small>}
   <div className="community-member-actions"><button className="quiet" onClick={()=>void toggleFollow(member)} disabled={busy===member.user_id}>{busy===member.user_id?'Saving…':following.includes(member.user_id)?'Following':'Follow'}</button><button className="primary" onClick={()=>onMessage(member.user_id)}><MessageCircle size={14}/> Message</button></div>
  </article>)}</div>:<div className="community-empty"><Users size={25}/><h3>{search?'No members match that search.':'Your circle is taking shape.'}</h3><p>{search?'Try another name or interest.':'New members with public profiles will appear here.'}</p></div>}
 </section>;
}

function DMMemberFinder({userId,notify,onMessage,onlineMemberIds}:{userId:string;notify:(message:string)=>void;onMessage:(memberId:string)=>void;onlineMemberIds:string[]}){
 const [profiles,setProfiles]=useState<Profile[]>([]);
 const [search,setSearch]=useState('');
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setError('Member search is not connected.');setLoading(false);return;}
  setLoading(true);setError('');
  const {data,error}=await supabase.from('profiles').select('user_id,name,bio,interests,photo,show_name').neq('user_id',userId).order('name').limit(200);
  if(error){setError('Members could not be loaded. Retry your search.');notify('Member search failed: '+error.message);}
  else setProfiles((data??[]) as Profile[]);
  setLoading(false);
 },[userId,notify]);
 useEffect(()=>{void load();},[load]);
 const visible=useMemo(()=>profiles.filter(p=>[displayName(p),p.bio,p.interests].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),[profiles,search]);
 return <section className="dm-member-finder dm-member-finder-compact" aria-label="Find a member">
  <div className="dm-finder-heading"><UserPlus size={16}/><div><b>Find member</b><small>Start a private conversation</small></div></div>
  <label className="dm-finder-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name or interest" aria-label="Search members by name or interest"/></label>
  <div className="dm-finder-results" aria-live="polite">
   {loading&&search.trim()?<div className="community-inbox-loading"><LoaderCircle size={16}/> Loading members…</div>:error?<div className="dm-finder-empty"><p>{error}</p><button type="button" className="quiet" onClick={()=>void load()}>Retry</button></div>:search.trim()?visible.length?visible.map(member=><article className="dm-finder-member" key={member.user_id}>
    {member.photo?<img src={member.photo} alt=""/>:<span className="community-member-avatar">{displayName(member).slice(0,1).toUpperCase()}</span>}
    <div className="dm-finder-member-copy"><b>{displayName(member)}</b><small className={onlineMemberIds.includes(member.user_id)?'community-presence online':'community-presence'}>{onlineMemberIds.includes(member.user_id)?'Online':'Offline'}</small></div>
    <button type="button" className="primary" onClick={()=>onMessage(member.user_id)}><MessageCircle size={14}/><span>Chat</span></button>
   </article>):<div className="dm-finder-empty"><b>No members found</b><p>Try another name or interest.</p></div>:<div className="dm-finder-hint">Search the WORDSMITH directory. Your existing chats remain below.</div>}
  </div>
 </section>;
}

function CommunityInbox({userId,notify,initialConversationId,onConversationOpened,onFindMember,onlineMemberIds,memberFinder}:{userId:string;notify:(message:string)=>void;initialConversationId:string|null;onConversationOpened:()=>void;onFindMember:()=>void;onlineMemberIds:string[];memberFinder?:ReactNode}){
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [authenticatedUserId,setAuthenticatedUserId]=useState(userId);
 const [activeId,setActiveId]=useState<string|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState('');
 const [editingMessageId,setEditingMessageId]=useState<string|null>(null);
 const [editDraft,setEditDraft]=useState('');
 const [loading,setLoading]=useState(true);
 const [inboxError,setInboxError]=useState('');
 const [messagesError,setMessagesError]=useState('');
 const [messagesLoading,setMessagesLoading]=useState(false);
 const [sending,setSending]=useState(false);
 const messageHistoryRef=useRef<HTMLDivElement|null>(null);
 const stickToBottomRef=useRef(true);
 const messageRequestRef=useRef(0);
 const active=conversations.find(c=>c.id===activeId)||null;
 const loadConversations=useCallback(async()=>{
  if(!supabase){setInboxError('Messaging is not connected in this deployment.');setLoading(false);return [];}
  setLoading(true);
  setInboxError('');
  try{
   const {data:authData,error:authError}=await supabase.auth.getUser();
   const activeUserId=authData.user?.id;
   if(authError||!activeUserId)throw new Error(authError?.message||'No authenticated account is available. Sign in again and retry.');
   setAuthenticatedUserId(activeUserId);
   const [asFirst,asSecond]=await Promise.all([
    supabase.from('community_conversations').select('id,participant_one,participant_two,last_message_at,last_message_sender_id,pinned_message_id').eq('participant_one',activeUserId),
    supabase.from('community_conversations').select('id,participant_one,participant_two,last_message_at,last_message_sender_id,pinned_message_id').eq('participant_two',activeUserId)
   ]);
   if(asFirst.error||asSecond.error)throw new Error(asFirst.error?.message||asSecond.error?.message||'Conversation lookup failed.');
   const combined=[...(asFirst.data??[]),...(asSecond.data??[])];
   const uniqueRows=Array.from(new Map(combined.map(row=>[row.id,row])).values());
   uniqueRows.sort((a,b)=>(b.last_message_at?new Date(b.last_message_at).getTime():0)-(a.last_message_at?new Date(a.last_message_at).getTime():0));
   const rows=uniqueRows.slice(0,80) as Omit<Conversation,'otherId'|'otherName'|'otherPhoto'|'lastBody'|'unread'>[];
   if(!rows.length){setConversations([]);return [];}
   const ids=rows.map(x=>x.id);
   const memberIds=[...new Set(rows.map(x=>x.participant_one===activeUserId?x.participant_two:x.participant_one))];
   const [profiles,reads,lastMessages]=await Promise.all([
    supabase.from('profiles').select('user_id,name,bio,interests,photo,show_name').in('user_id',memberIds),
    supabase.from('community_conversation_reads').select('conversation_id,last_read_at').eq('user_id',activeUserId).in('conversation_id',ids),
    supabase.from('community_messages').select('id,conversation_id,sender_id,body,created_at,edited_at,deleted_for_everyone_at').in('conversation_id',ids).order('created_at',{ascending:false}).limit(400)
   ]);
   const partialErrors=[profiles.error,reads.error,lastMessages.error].filter(Boolean);
   const profileMap=new Map(((profiles.data??[]) as Profile[]).map(p=>[p.user_id,p]));
   const readMap=new Map((reads.data??[]).map(x=>[x.conversation_id,x.last_read_at]));
   const lastMap=new Map<string,Message>();
   for(const message of (lastMessages.data??[]) as Message[])if(!lastMap.has(message.conversation_id))lastMap.set(message.conversation_id,message);
   const result=rows.map(row=>{
    const otherId=row.participant_one===activeUserId?row.participant_two:row.participant_one;
    const profile=profileMap.get(otherId);
    const last=lastMap.get(row.id);
    const lastRead=readMap.get(row.id);
    const unread=Boolean(last&&last.sender_id!==activeUserId&&(!lastRead||new Date(last.created_at)>new Date(lastRead)));
    return {...row,otherId,otherName:displayName(profile),otherPhoto:profile?.photo||'',lastBody:last?.body||'Start a conversation',unread};
   });
   setConversations(result);
   if(partialErrors.length)setInboxError('Some conversation details could not be refreshed. Your inbox is still available.');
   return result;
  }catch(error){
   const detail=error instanceof Error?error.message:'Unknown inbox error';
   setConversations([]);
   setInboxError('Your inbox could not load. '+detail);
   notify('Direct Messages could not load: '+detail);
   return [];
  }finally{setLoading(false);}
 },[notify]);
 const loadMessages=useCallback(async(conversationId:string)=>{
  if(!supabase){setMessagesError('Messaging is not connected in this deployment.');setMessagesLoading(false);return;}
  const requestId=++messageRequestRef.current;
  setMessagesError('');
  setMessagesLoading(true);
  const {data,error}=await supabase.from('community_messages').select('id,conversation_id,sender_id,body,created_at,edited_at,deleted_for_everyone_at').eq('conversation_id',conversationId).order('created_at',{ascending:false}).limit(200);
  if(requestId!==messageRequestRef.current)return;
  if(error){setMessagesError('This conversation could not be loaded. Check your connection and retry.');notify('Messages could not be opened: '+error.message);setMessagesLoading(false);return;}
  const rows=((data??[]) as Message[]).reverse();
  const ids=rows.map(message=>message.id);
  const incoming=rows.filter(message=>message.sender_id!==authenticatedUserId).map(message=>message.id);
  if(incoming.length){
   const now=new Date().toISOString();
   const seed=await supabase.from('community_message_receipts').upsert(incoming.map(message_id=>({message_id,user_id:authenticatedUserId,delivered_at:now})),{onConflict:'message_id,user_id',ignoreDuplicates:true});
   if(seed.error)notify('Delivery receipts could not be saved: '+seed.error.message);
   else{
    const delivered=await supabase.from('community_message_receipts').update({delivered_at:now}).eq('user_id',authenticatedUserId).in('message_id',incoming).is('delivered_at',null);
    if(delivered.error)notify('Delivery status could not be updated: '+delivered.error.message);
    if(document.visibilityState==='visible'){
     const seen=await supabase.from('community_message_receipts').update({seen_at:now,delivered_at:now}).eq('user_id',authenticatedUserId).in('message_id',incoming).is('seen_at',null);
     if(seen.error)notify('Seen status could not be updated: '+seen.error.message);
    }
   }
  }
  const receipts=ids.length?await supabase.from('community_message_receipts').select('message_id,delivered_at,seen_at').in('message_id',ids):{data:[],error:null};
  if(requestId!==messageRequestRef.current)return;
  if(receipts.error)notify('Message receipts could not be refreshed: '+receipts.error.message);
  const receiptMap=new Map((receipts.data??[]).map(receipt=>[receipt.message_id,receipt]));
  setMessages(rows.map(message=>({...message,delivered_at:receiptMap.get(message.id)?.delivered_at??null,seen_at:receiptMap.get(message.id)?.seen_at??null})));
  setMessagesLoading(false);
 },[notify,authenticatedUserId]);
 const markConversationRead=useCallback(async(conversationId:string)=>{
  if(!supabase)return;
  const now=new Date().toISOString();
  const {error}=await supabase.from('community_conversation_reads').upsert({conversation_id:conversationId,user_id:authenticatedUserId,last_read_at:now},{onConflict:'conversation_id,user_id'});
  if(error)notify('Read status could not be updated: '+error.message);
  else{
   setConversations(old=>old.map(c=>c.id===conversationId?{...c,unread:false}:c));
   window.dispatchEvent(new Event('wordsmith-dm-unread-updated'));
   void supabase.from('community_notifications').update({read_at:now}).eq('recipient_id',authenticatedUserId).eq('conversation_id',conversationId).is('read_at',null);
  }
 },[authenticatedUserId,notify]);
 const openConversation=useCallback(async(conversationId:string)=>{
  stickToBottomRef.current=true;
  setActiveId(conversationId);
  await markConversationRead(conversationId);
  onConversationOpened();
 },[markConversationRead,onConversationOpened]);
 useEffect(()=>{void loadConversations();},[loadConversations]);
 // Keep the inbox list visible on entry. Open a thread only after an explicit
 // selection or when navigation supplies a conversation ID from Discover.
 useEffect(()=>{
  if(activeId){stickToBottomRef.current=true;setMessages([]);void loadMessages(activeId);}
  else{messageRequestRef.current++;setMessages([]);}
 },[activeId,loadMessages]);
 useEffect(()=>{
  if(!initialConversationId)return;
  let live=true;
  (async()=>{const rows=await loadConversations();if(!live)return;if(rows.some(row=>row.id===initialConversationId)){await openConversation(initialConversationId);}else{setActiveId(null);setMessages([]);notify('That conversation is no longer available. Your inbox is open.');}})();
  return()=>{live=false;};
 },[initialConversationId,loadConversations,openConversation,notify]);
 useEffect(()=>{
  if(!supabase)return;
  const channel=supabase.channel('wordsmith-inbox-'+authenticatedUserId)
   .on('postgres_changes',{event:'*',schema:'public',table:'community_messages'},payload=>{
    void loadConversations();
    const row=(payload.new||payload.old) as {id?:string;conversation_id?:string;sender_id?:string}|undefined;
    if(payload.eventType==='INSERT'&&row?.id&&row.sender_id!==authenticatedUserId){const now=new Date().toISOString();void supabase!.from('community_message_receipts').upsert({message_id:row.id,user_id:authenticatedUserId,delivered_at:now},{onConflict:'message_id,user_id',ignoreDuplicates:true}).then(()=>supabase!.from('community_message_receipts').update({delivered_at:now}).eq('message_id',row.id!).eq('user_id',authenticatedUserId).is('delivered_at',null));}
    if(activeId&&row?.conversation_id===activeId){void loadMessages(activeId);if((payload.new as {sender_id?:string}|undefined)?.sender_id!==authenticatedUserId&&document.visibilityState==='visible')void markConversationRead(activeId);}
   })
   .on('postgres_changes',{event:'*',schema:'public',table:'community_conversations'},()=>void loadConversations())
   .subscribe();
  return()=>{void supabase?.removeChannel(channel);};
 },[authenticatedUserId,activeId,loadConversations,loadMessages,markConversationRead]);
 useEffect(()=>{if(!activeId)return;const onVisible=()=>{if(document.visibilityState==='visible'){void loadMessages(activeId);void markConversationRead(activeId);}};document.addEventListener('visibilitychange',onVisible);return()=>document.removeEventListener('visibilitychange',onVisible);},[activeId,loadMessages,markConversationRead]);
 async function sendMessage(){
  if(!supabase||!activeId||!draft.trim()||sending)return;
  stickToBottomRef.current=true;
  setSending(true);
  const {error}=await supabase.from('community_messages').insert({conversation_id:activeId,sender_id:authenticatedUserId,body:draft.trim()});
  if(error)notify('Your message could not be sent: '+error.message);
  else{setDraft('');await loadMessages(activeId);await loadConversations();await markConversationRead(activeId);}
  setSending(false);
 }
 async function saveEdit(messageId:string){
  if(!supabase||!editDraft.trim())return;
  const {error}=await supabase.rpc('edit_community_message',{p_message_id:messageId,p_body:editDraft.trim()});
  if(error){notify('The message could not be edited: '+error.message);return;}
  setEditingMessageId(null);setEditDraft('');if(activeId)await loadMessages(activeId);await loadConversations();
 }
 async function deleteForEveryone(message:Message){
  if(!supabase)return;
  if(!window.confirm('Delete this message for everyone in the conversation?'))return;
  const {error}=await supabase.rpc('delete_community_message_for_everyone',{p_message_id:message.id});
  if(error){notify('The message could not be deleted: '+error.message);return;}
  if(activeId)await loadMessages(activeId);await loadConversations();
 }
 async function setPinnedMessage(message:Message|null){
  if(!supabase||!activeId)return;
  const {error}=await supabase.rpc('set_community_pinned_message',{p_conversation_id:activeId,p_message_id:message?.id??null});
  if(error){notify('The pinned message could not be updated: '+error.message);return;}
  setConversations(old=>old.map(row=>row.id===activeId?{...row,pinned_message_id:message?.id??null}:row));
 }
 useEffect(()=>{
  if(!stickToBottomRef.current)return;
  const frame=requestAnimationFrame(()=>{const node=messageHistoryRef.current;if(node)node.scrollTop=node.scrollHeight;});
  return()=>cancelAnimationFrame(frame);
 },[messages]);
 const handleHistoryScroll=()=>{const node=messageHistoryRef.current;if(node)stickToBottomRef.current=node.scrollHeight-node.scrollTop-node.clientHeight<120;};
 return <section className="community-messaging">
  <div className="community-dm-toolbar"><div className="dm-title-lockup"><span className="dm-title-mark">W</span><div><b>Messages</b><small>Private conversations</small></div></div><span className="dm-live-count">{conversations.length?`${conversations.length} chats`:''}</span></div>
  <div className={"community-inbox-layout"+(active?" has-active-thread":"")}>
   <aside className={'community-conversation-list'+(active?' mobile-conversation-hidden':'')}>
    {memberFinder}
    <div className="community-inbox-label">YOUR CHATS <span>{conversations.filter(c=>c.unread).length||''}</span></div>
    {inboxError&&<div className="community-inbox-error" role="status"><span>{inboxError}</span><button type="button" onClick={()=>void loadConversations()}>Retry</button></div>}
    {loading?<div className="community-inbox-loading"><LoaderCircle size={18}/> Loading conversations…</div>:conversations.length?conversations.map(c=><button key={c.id} className={'community-conversation-item'+(activeId===c.id?' active':'')+(c.unread?' unread':'')} onClick={()=>void openConversation(c.id)}>
     {c.otherPhoto?<img src={c.otherPhoto} alt=""/>:<span className="community-member-avatar">{c.otherName.slice(0,1).toUpperCase()}</span>}
     <span className="community-conversation-copy"><b>{c.otherName}</b><small className={onlineMemberIds.includes(c.otherId)?'community-presence online':'community-presence'}>{onlineMemberIds.includes(c.otherId)?'Online':'Offline'}</small><small>{c.lastBody}</small></span><span className="community-conversation-meta">{c.last_message_at&&<small>{timeLabel(c.last_message_at)}</small>}{c.unread&&<i/>}</span>
    </button>):<div className="community-inbox-empty"><MessageCircle size={24}/><b>No chats yet</b><p>Find a member to start a conversation.</p></div>}
   </aside>
   <div className={'community-thread'+(!active?' mobile-thread-hidden':'')}>
    {active?<><header className="community-thread-head"><button className="community-thread-back" onClick={()=>setActiveId(null)}><ArrowLeft size={16}/><span>Inbox</span></button>{active.otherPhoto?<img src={active.otherPhoto} alt=""/>:<span className="community-member-avatar">{active.otherName.slice(0,1).toUpperCase()}</span>}<div><b>{active.otherName}</b><small className={onlineMemberIds.includes(active.otherId)?'community-presence online':'community-presence'}>{onlineMemberIds.includes(active.otherId)?'Online':'Offline'} · Private conversation</small></div></header>
     {active.pinned_message_id&&messages.some(m=>m.id===active.pinned_message_id)&&<div className="community-pinned-message"><Pin size={15}/><span><b>Pinned message</b><small>{messages.find(m=>m.id===active.pinned_message_id)?.body}</small></span><button type="button" onClick={()=>void setPinnedMessage(null)}>Unpin</button></div>}
     <div className="community-message-history" ref={messageHistoryRef} onScroll={handleHistoryScroll}>{messagesError?<div className="community-thread-empty" role="alert"><MessageCircle size={25}/><b>Messages could not be displayed</b><p>{messagesError}</p><button type="button" className="quiet" onClick={()=>void loadMessages(activeId!)}>Retry</button></div>:messagesLoading?<div className="community-inbox-loading"><LoaderCircle size={18}/> Loading messages…</div>:messages.length?messages.map(message=>{const adminDeleted=message.body==="This message was deleted by app admin.";const deleted=Boolean(message.deleted_for_everyone_at)||adminDeleted;return <div key={message.id} className={'community-message-row'+(message.sender_id===authenticatedUserId?' mine':'')}><div className={"community-message-bubble"+(deleted?" community-message-deleted":"")}><p>{deleted?<strong><em>{adminDeleted?'This message was deleted by app admin.':'This message was deleted.'}</em></strong>:message.body}</p>{!deleted&&<small>{timeLabel(message.created_at)}{message.edited_at&&<span className="community-message-edited"> · edited</span>}{message.sender_id===authenticatedUserId&&<span className="community-message-status">{message.seen_at?'Seen ✓✓':message.delivered_at?'Delivered ✓✓':'Sent ✓'}</span>}</small>}{!deleted&&<div className="community-message-tools">{message.sender_id===authenticatedUserId&&<><button type="button" onClick={()=>{setEditingMessageId(message.id);setEditDraft(message.body);}}><Pencil size={12}/> Edit</button><button type="button" onClick={()=>void deleteForEveryone(message)}><Trash2 size={12}/> Delete for everyone</button></>}<button type="button" onClick={()=>void setPinnedMessage(message)}><Pin size={12}/>{active?.pinned_message_id===message.id?'Unpin':'Pin'}</button></div>}{editingMessageId===message.id&&<form className="community-message-edit" onSubmit={e=>{e.preventDefault();void saveEdit(message.id);}}><textarea rows={2} maxLength={4000} value={editDraft} onChange={e=>setEditDraft(e.target.value)}/><div><button type="button" onClick={()=>setEditingMessageId(null)}><X size={13}/> Cancel</button><button type="submit" disabled={!editDraft.trim()}><Check size={13}/> Save</button></div></form>}</div></div>}):<div className="community-thread-empty"><MessageCircle size={25}/><b>Begin the conversation</b><p>Say hello, discuss a book or exchange ideas about writing.</p></div>}</div>
     <form className="community-message-compose" onSubmit={e=>{e.preventDefault();void sendMessage();}}><textarea rows={2} maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void sendMessage();}}}/><button className="primary" disabled={!draft.trim()||sending}><Send size={15}/><span>{sending?'Sending…':'Send'}</span></button></form>
    </>:<div className="community-thread-placeholder"><MessageCircle size={30}/><h3>Your chats</h3><p>Choose a chat or find a member to begin.</p></div>}
   </div>
  </div>
 </section>;
}

export default function Community({userId,isOwner,notify,onOpenWork,onlineMemberIds=[],initialTab='for-you',onTabChange,mode='community',onOpenDM,onOpenCommunity,requestedConversationId=null,onRequestedConversationHandled}:{userId:string;isOwner:boolean;notify:(message:string)=>void;onOpenWork:(work:{work_id:string;title:string;author:string;category:string;summary:string;body:string;cover:string;published_at:string})=>void;onlineMemberIds?:string[];initialTab?:'for-you'|'quotes';onTabChange?:(tab:'for-you'|'quotes')=>void;mode?:'community'|'dm';onOpenDM?:(conversationId:string)=>void;onOpenCommunity?:()=>void;requestedConversationId?:string|null;onRequestedConversationHandled?:()=>void}){
 const [section,setSection]=useState<Section>(mode==='dm'?'messages':initialTab==='quotes'?'quotes':'feed');
 const [initialConversationId,setInitialConversationId]=useState<string|null>(null);
 const changeSection=useCallback((next:Section)=>{setSection(next);if(next==='quotes')onTabChange?.('quotes');else if(next==='feed')onTabChange?.('for-you');window.scrollTo({top:0,behavior:'smooth'});},[onTabChange]);
 const clearInitialConversation=useCallback(()=>setInitialConversationId(null),[]);
 useEffect(()=>{if(requestedConversationId){setInitialConversationId(requestedConversationId);onRequestedConversationHandled?.();}},[requestedConversationId,onRequestedConversationHandled]);

 const startMessage=async(memberId:string)=>{
  if(!supabase)return;
  const participantOne=userId<memberId?userId:memberId;
  const participantTwo=userId<memberId?memberId:userId;
  const lookup=()=>supabase!.from('community_conversations').select('id').eq('participant_one',participantOne).eq('participant_two',participantTwo).maybeSingle();
  const existing=await lookup();
  if(existing.error){notify('A private conversation could not be opened: '+existing.error.message);return;}
  let conversationId=existing.data?.id as string|undefined;
  if(!conversationId){
   const created=await supabase.from('community_conversations').insert({participant_one:participantOne,participant_two:participantTwo,created_by:userId}).select('id').single();
   if(created.error){
    if(created.error.code==='23505'){
     const retry=await lookup();
     if(retry.error||!retry.data){notify('A private conversation could not be opened. Please try again.');return;}
     conversationId=retry.data.id;
    }else{notify('A private conversation could not be started: '+created.error.message);return;}
   }else conversationId=created.data.id;
  }
  if(!conversationId){notify('A private conversation could not be opened. Please try again.');return;}
  if(onOpenDM){onOpenDM(conversationId);return;}
  setInitialConversationId(conversationId);
  changeSection('messages');
 };
 const nav=[{id:'feed' as const,label:'Feed',icon:BookOpen},{id:'discover' as const,label:'Discover',icon:Compass},{id:'quotes' as const,label:'Shared passages',icon:PenLine}];
 if(mode==='dm')return <section className="community-redesign community-dm-portal" aria-label="WORDSMITH Direct Messages"><div className="community-workspace community-workspace-messages"><CommunityInbox userId={userId} notify={notify} initialConversationId={initialConversationId} onConversationOpened={clearInitialConversation} onFindMember={()=>undefined} onlineMemberIds={onlineMemberIds} memberFinder={<DMMemberFinder userId={userId} notify={notify} onMessage={startMessage} onlineMemberIds={onlineMemberIds}/>}/></div></section>;
 return <section className="community-redesign" aria-label="WORDSMITH Community">
  <nav className="community-primary-tabs" aria-label="Community destinations">{nav.map(item=>{const Icon=item.icon;const label=item.id==='quotes'?'Passages':item.label;const active=section===item.id;return <button key={item.id} id={'community-tab-'+item.id} type="button" aria-current={active?'page':undefined} aria-label={item.id==='quotes'?'Shared passages':item.label} title={item.id==='quotes'?'Shared passages':item.label} className={active?'active':''} onClick={()=>changeSection(item.id)}><Icon size={17}/><span>{label}</span></button>;})}</nav>
  <section id="community-workspace" className={'community-workspace community-workspace-'+section} aria-label={nav.find(item=>item.id===section)?.label||'Community feed'} key={section}>
   {section==='feed'&&<CommunityFeed userId={userId} isOwner={isOwner} notify={notify} onOpenWork={onOpenWork} initialTab="for-you"/>}
   {section==='discover'&&<CommunityDiscover userId={userId} notify={notify} onMessage={startMessage} onlineMemberIds={onlineMemberIds}/>}
   {section==='messages'&&<CommunityInbox userId={userId} notify={notify} initialConversationId={initialConversationId} onConversationOpened={clearInitialConversation} onFindMember={()=>onOpenCommunity?.()} onlineMemberIds={onlineMemberIds} />}
   {section==='quotes'&&<section className="community-shared-passages"><div className="community-section-intro"><div><span className="eyebrow">FROM THE READING ROOM</span><h3>Shared passages</h3><p>Lines and passages readers have chosen to share from published works.</p></div></div><QuoteWall notify={notify} onOpenWork={onOpenWork}/></section>}
  </section>
 </section>;
}
