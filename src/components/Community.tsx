import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, BookOpen, Compass, MessageCircle, PenLine, Search, Send, UserPlus, Users, CheckCheck, ArrowLeft, LoaderCircle, Pin, Pencil, Trash2, Check, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import CommunityFeed from './CommunityFeed';
import QuoteWall from './QuoteWall';

type Section='feed'|'discover'|'messages'|'notifications'|'quotes';
type Profile={user_id:string;name:string;bio:string;interests:string;photo:string;show_name:boolean};
type Conversation={id:string;participant_one:string;participant_two:string;last_message_at:string|null;last_message_sender_id:string|null;pinned_message_id:string|null;otherId:string;otherName:string;otherPhoto:string;lastBody:string;unread:boolean};
type Message={id:string;conversation_id:string;sender_id:string;body:string;created_at:string;edited_at?:string|null;deleted_for_everyone_at?:string|null;delivered_at?:string|null;seen_at?:string|null};
type Notification={id:string;actor_id:string|null;kind:'follow'|'reaction'|'comment'|'message';post_id:string|null;conversation_id:string|null;message_id:string|null;created_at:string;read_at:string|null;actorName:string;actorPhoto:string;postBody:string};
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

function CommunityInbox({userId,notify,initialConversationId,onUnreadChange,onConversationOpened,onFindMember,onNotificationRead,onlineMemberIds}:{userId:string;notify:(message:string)=>void;initialConversationId:string|null;onUnreadChange:(count:number)=>void;onConversationOpened:()=>void;onFindMember:()=>void;onNotificationRead:()=>void;onlineMemberIds:string[]}){
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [activeId,setActiveId]=useState<string|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState('');
 const [editingMessageId,setEditingMessageId]=useState<string|null>(null);
 const [editDraft,setEditDraft]=useState('');
 const [loading,setLoading]=useState(true);
 const [messagesLoading,setMessagesLoading]=useState(false);
 const [sending,setSending]=useState(false);
 const active=conversations.find(c=>c.id===activeId)||null;
 const loadConversations=useCallback(async()=>{
  if(!supabase)return;
  const {data,error}=await supabase.from('community_conversations').select('id,participant_one,participant_two,last_message_at,last_message_sender_id,pinned_message_id').or('participant_one.eq.'+userId+',participant_two.eq.'+userId).order('last_message_at',{ascending:false,nullsFirst:false}).limit(80);
  if(error){notify('Your message inbox could not load: '+error.message);setLoading(false);return;}
  const rows=(data??[]) as Omit<Conversation,'otherId'|'otherName'|'otherPhoto'|'lastBody'|'unread'>[];
  if(!rows.length){setConversations([]);onUnreadChange(0);setLoading(false);return;}
  const ids=rows.map(x=>x.id);
  const memberIds=[...new Set(rows.map(x=>x.participant_one===userId?x.participant_two:x.participant_one))];
  const [profiles,reads,lastMessages]=await Promise.all([
   supabase.from('profiles').select('user_id,name,bio,interests,photo,show_name').in('user_id',memberIds),
   supabase.from('community_conversation_reads').select('conversation_id,last_read_at').eq('user_id',userId).in('conversation_id',ids),
   supabase.from('community_messages').select('id,conversation_id,sender_id,body,created_at,edited_at,deleted_for_everyone_at').in('conversation_id',ids).order('created_at',{ascending:false}).limit(400)
  ]);
  if(profiles.error||reads.error||lastMessages.error){notify('Some inbox details could not be loaded.');setLoading(false);return;}
  const profileMap=new Map(((profiles.data??[]) as Profile[]).map(p=>[p.user_id,p]));
  const readMap=new Map((reads.data??[]).map(x=>[x.conversation_id,x.last_read_at]));
  const lastMap=new Map<string,Message>();
  for(const message of (lastMessages.data??[]) as Message[])if(!lastMap.has(message.conversation_id))lastMap.set(message.conversation_id,message);
  const result=rows.map(row=>{
   const otherId=row.participant_one===userId?row.participant_two:row.participant_one;
   const profile=profileMap.get(otherId);
   const last=lastMap.get(row.id);
   const lastRead=readMap.get(row.id);
   const unread=Boolean(last&&last.sender_id!==userId&&(!lastRead||new Date(last.created_at)>new Date(lastRead)));
   return {...row,otherId,otherName:displayName(profile),otherPhoto:profile?.photo||'',lastBody:last?.body||'Start a conversation',unread};
  });
  setConversations(result);
  onUnreadChange(result.filter(x=>x.unread).length);
  setLoading(false);
 },[userId,notify,onUnreadChange]);
 const loadMessages=useCallback(async(conversationId:string)=>{
  if(!supabase)return;
  setMessagesLoading(true);
  const {data,error}=await supabase.from('community_messages').select('id,conversation_id,sender_id,body,created_at,edited_at,deleted_for_everyone_at').eq('conversation_id',conversationId).order('created_at',{ascending:true}).limit(200);
  if(error){notify('Messages could not be opened: '+error.message);setMessagesLoading(false);return;}
  const rows=(data??[]) as Message[];
  const ids=rows.map(message=>message.id);
  const incoming=rows.filter(message=>message.sender_id!==userId).map(message=>message.id);
  if(incoming.length){
   const now=new Date().toISOString();
   const seed=await supabase.from('community_message_receipts').upsert(incoming.map(message_id=>({message_id,user_id:userId,delivered_at:now})),{onConflict:'message_id,user_id',ignoreDuplicates:true});
   if(seed.error)notify('Delivery receipts could not be saved: '+seed.error.message);
   else{
    const delivered=await supabase.from('community_message_receipts').update({delivered_at:now}).eq('user_id',userId).in('message_id',incoming).is('delivered_at',null);
    if(delivered.error)notify('Delivery status could not be updated: '+delivered.error.message);
    if(document.visibilityState==='visible'){
     const seen=await supabase.from('community_message_receipts').update({seen_at:now,delivered_at:now}).eq('user_id',userId).in('message_id',incoming).is('seen_at',null);
     if(seen.error)notify('Seen status could not be updated: '+seen.error.message);
    }
   }
  }
  const receipts=ids.length?await supabase.from('community_message_receipts').select('message_id,delivered_at,seen_at').in('message_id',ids):{data:[],error:null};
  if(receipts.error)notify('Message receipts could not be refreshed: '+receipts.error.message);
  const receiptMap=new Map((receipts.data??[]).map(receipt=>[receipt.message_id,receipt]));
  setMessages(rows.map(message=>({...message,delivered_at:receiptMap.get(message.id)?.delivered_at??null,seen_at:receiptMap.get(message.id)?.seen_at??null})));
  setMessagesLoading(false);
 },[notify,userId]);
 const markConversationRead=useCallback(async(conversationId:string)=>{
  if(!supabase)return;
  const now=new Date().toISOString();
  const {error}=await supabase.from('community_conversation_reads').upsert({conversation_id:conversationId,user_id:userId,last_read_at:now},{onConflict:'conversation_id,user_id'});
  if(error)notify('Read status could not be updated: '+error.message);
  else{
   setConversations(old=>old.map(c=>c.id===conversationId?{...c,unread:false}:c));
   const notificationResult=await supabase.from('community_notifications').update({read_at:now}).eq('recipient_id',userId).eq('conversation_id',conversationId).is('read_at',null);
   if(notificationResult.error)notify('Message notifications could not be marked as read: '+notificationResult.error.message);
   else onNotificationRead();
  }
 },[userId,notify,onNotificationRead]);
 const openConversation=useCallback(async(conversationId:string)=>{
  setActiveId(conversationId);
  await Promise.all([loadMessages(conversationId),markConversationRead(conversationId)]);
  onConversationOpened();
 },[loadMessages,markConversationRead,onConversationOpened]);
 useEffect(()=>{void loadConversations();},[loadConversations]);
 useEffect(()=>{
  if(!initialConversationId)return;
  let live=true;
  (async()=>{await loadConversations();if(live){await openConversation(initialConversationId);}})();
  return()=>{live=false;};
 },[initialConversationId,loadConversations,openConversation]);
 useEffect(()=>{
  if(!supabase)return;
  const channel=supabase.channel('wordsmith-inbox-'+userId)
   .on('postgres_changes',{event:'*',schema:'public',table:'community_messages'},payload=>{
    void loadConversations();
    const row=(payload.new||payload.old) as {id?:string;conversation_id?:string;sender_id?:string}|undefined;
    if(payload.eventType==='INSERT'&&row?.id&&row.sender_id!==userId){const now=new Date().toISOString();void supabase!.from('community_message_receipts').upsert({message_id:row.id,user_id:userId,delivered_at:now},{onConflict:'message_id,user_id',ignoreDuplicates:true}).then(()=>supabase!.from('community_message_receipts').update({delivered_at:now}).eq('message_id',row.id!).eq('user_id',userId).is('delivered_at',null));}
    if(activeId&&row?.conversation_id===activeId){void loadMessages(activeId);if((payload.new as {sender_id?:string}|undefined)?.sender_id!==userId&&document.visibilityState==='visible')void markConversationRead(activeId);}
   })
   .on('postgres_changes',{event:'*',schema:'public',table:'community_conversations'},()=>void loadConversations())
   .on('postgres_changes',{event:'*',schema:'public',table:'community_message_receipts'},()=>{if(activeId)void loadMessages(activeId);})
   .subscribe();
  return()=>{void supabase?.removeChannel(channel);};
 },[userId,activeId,loadConversations,loadMessages,markConversationRead]);
 useEffect(()=>{if(!activeId)return;const onVisible=()=>{if(document.visibilityState==='visible'){void loadMessages(activeId);void markConversationRead(activeId);}};document.addEventListener('visibilitychange',onVisible);return()=>document.removeEventListener('visibilitychange',onVisible);},[activeId,loadMessages,markConversationRead]);
 async function sendMessage(){
  if(!supabase||!activeId||!draft.trim()||sending)return;
  setSending(true);
  const {error}=await supabase.from('community_messages').insert({conversation_id:activeId,sender_id:userId,body:draft.trim()});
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
 return <section className="community-messaging">
  <div className="community-section-intro"><div><span className="eyebrow">PRIVATE CONVERSATIONS</span><h3>Direct Messages</h3></div><button className="quiet" onClick={onFindMember}><UserPlus size={15}/> Find a member</button></div>
  <div className={"community-inbox-layout"+(activeId?" has-active-thread":"")}>
   <aside className={'community-conversation-list'+(activeId?' mobile-conversation-hidden':'')}>
    <div className="community-inbox-label">YOUR INBOX <span>{conversations.filter(c=>c.unread).length||''}</span></div>
    {loading?<div className="community-inbox-loading"><LoaderCircle size={18}/> Loading conversations…</div>:conversations.length?conversations.map(c=><button key={c.id} className={'community-conversation-item'+(activeId===c.id?' active':'')+(c.unread?' unread':'')} onClick={()=>void openConversation(c.id)}>
     {c.otherPhoto?<img src={c.otherPhoto} alt=""/>:<span className="community-member-avatar">{c.otherName.slice(0,1).toUpperCase()}</span>}
     <span className="community-conversation-copy"><b>{c.otherName}</b><small className={onlineMemberIds.includes(c.otherId)?'community-presence online':'community-presence'}>{onlineMemberIds.includes(c.otherId)?'Online':'Offline'}</small><small>{c.lastBody}</small></span><span className="community-conversation-meta">{c.last_message_at&&<small>{timeLabel(c.last_message_at)}</small>}{c.unread&&<i/>}</span>
    </button>):<div className="community-inbox-empty"><MessageCircle size={24}/><b>No messages yet</b><p>Visit Discover and message a reader or writer to begin.</p></div>}
   </aside>
   <div className={'community-thread'+(!activeId?' mobile-thread-hidden':'')}>
    {active?<><header className="community-thread-head"><button className="community-thread-back" onClick={()=>setActiveId(null)}><ArrowLeft size={16}/><span>Inbox</span></button>{active.otherPhoto?<img src={active.otherPhoto} alt=""/>:<span className="community-member-avatar">{active.otherName.slice(0,1).toUpperCase()}</span>}<div><b>{active.otherName}</b><small className={onlineMemberIds.includes(active.otherId)?'community-presence online':'community-presence'}>{onlineMemberIds.includes(active.otherId)?'Online':'Offline'} · Private conversation</small></div></header>
     {active.pinned_message_id&&messages.some(m=>m.id===active.pinned_message_id)&&<div className="community-pinned-message"><Pin size={15}/><span><b>Pinned message</b><small>{messages.find(m=>m.id===active.pinned_message_id)?.body}</small></span><button type="button" onClick={()=>void setPinnedMessage(null)}>Unpin</button></div>}
     <div className="community-message-history">{messagesLoading?<div className="community-inbox-loading"><LoaderCircle size={18}/> Loading messages…</div>:messages.length?messages.map(message=>{const adminDeleted=message.body==="This message was deleted by app admin.";const deleted=Boolean(message.deleted_for_everyone_at)||adminDeleted;return <div key={message.id} className={'community-message-row'+(message.sender_id===userId?' mine':'')}><div className={"community-message-bubble"+(deleted?" community-message-deleted":"")}><p>{deleted?<strong><em>{adminDeleted?'This message was deleted by app admin.':'This message was deleted.'}</em></strong>:message.body}</p>{!deleted&&<small>{timeLabel(message.created_at)}{message.edited_at&&<span className="community-message-edited"> · edited</span>}{message.sender_id===userId&&<span className="community-message-status">{message.seen_at?'Seen ✓✓':message.delivered_at?'Delivered ✓✓':'Sent ✓'}</span>}</small>}{!deleted&&<div className="community-message-tools">{message.sender_id===userId&&<><button type="button" onClick={()=>{setEditingMessageId(message.id);setEditDraft(message.body);}}><Pencil size={12}/> Edit</button><button type="button" onClick={()=>void deleteForEveryone(message)}><Trash2 size={12}/> Delete for everyone</button></>}<button type="button" onClick={()=>void setPinnedMessage(message)}><Pin size={12}/>{active?.pinned_message_id===message.id?'Unpin':'Pin'}</button></div>}{editingMessageId===message.id&&<form className="community-message-edit" onSubmit={e=>{e.preventDefault();void saveEdit(message.id);}}><textarea rows={2} maxLength={4000} value={editDraft} onChange={e=>setEditDraft(e.target.value)}/><div><button type="button" onClick={()=>setEditingMessageId(null)}><X size={13}/> Cancel</button><button type="submit" disabled={!editDraft.trim()}><Check size={13}/> Save</button></div></form>}</div></div>}):<div className="community-thread-empty"><MessageCircle size={25}/><b>Begin the conversation</b><p>Say hello, discuss a book or exchange ideas about writing.</p></div>}</div>
     <form className="community-message-compose" onSubmit={e=>{e.preventDefault();void sendMessage();}}><textarea rows={2} maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void sendMessage();}}}/><button className="primary" disabled={!draft.trim()||sending}><Send size={15}/><span>{sending?'Sending…':'Send'}</span></button></form>
    </>:<div className="community-thread-placeholder"><MessageCircle size={30}/><h3>Your conversations</h3><p>Select a member from your inbox, or discover someone new to start a conversation.</p></div>}
   </div>
  </div>
 </section>;
}

function CommunityNotifications({userId,notify,onNavigate,onUnreadChange}:{userId:string;notify:(message:string)=>void;onNavigate:(section:'feed'|'discover'|'messages',conversationId?:string|null)=>void;onUnreadChange:(count:number)=>void}){
 const [items,setItems]=useState<Notification[]>([]);
 const [loading,setLoading]=useState(true);
 const [filter,setFilter]=useState<'all'|'unread'>('all');
 const load=useCallback(async()=>{
  if(!supabase)return;
  const {data,error}=await supabase.from('community_notifications').select('id,actor_id,kind,post_id,conversation_id,message_id,created_at,read_at').eq('recipient_id',userId).order('created_at',{ascending:false}).limit(80);
  if(error){notify('Notifications could not load: '+error.message);setLoading(false);return;}
  const rows=(data??[]) as Omit<Notification,'actorName'|'actorPhoto'|'postBody'>[];
  const actorIds=[...new Set(rows.map(x=>x.actor_id).filter(Boolean))] as string[];
  const postIds=[...new Set(rows.map(x=>x.post_id).filter(Boolean))] as string[];
  const [profiles,posts]=await Promise.all([
   actorIds.length?supabase.from('profiles').select('user_id,name,bio,interests,photo,show_name').in('user_id',actorIds):Promise.resolve({data:[],error:null}),
   postIds.length?supabase.from('community_posts').select('id,body').in('id',postIds):Promise.resolve({data:[],error:null})
  ]);
  if(profiles.error||posts.error){notify('Notification details could not be loaded.');setLoading(false);return;}
  const profileMap=new Map(((profiles.data??[]) as Profile[]).map(p=>[p.user_id,p]));
  const postMap=new Map((posts.data??[]).map(p=>[p.id,p.body]));
  const mapped=rows.map(row=>{const profile=row.actor_id?profileMap.get(row.actor_id):undefined;return {...row,actorName:displayName(profile),actorPhoto:profile?.photo||'',postBody:row.post_id?postMap.get(row.post_id)||'A community post': ''};});
  setItems(mapped);
  onUnreadChange(mapped.filter(x=>!x.read_at).length);
  setLoading(false);
 },[userId,notify,onUnreadChange]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  if(!supabase)return;
  const channel=supabase.channel('wordsmith-notifications-'+userId)
   .on('postgres_changes',{event:'*',schema:'public',table:'community_notifications',filter:'recipient_id=eq.'+userId},()=>void load())
   .subscribe();
  const refresh=()=>{if(document.visibilityState==='visible')void load();};
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  return()=>{void supabase?.removeChannel(channel);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);};
 },[userId,load]);
 async function markRead(item:Notification){
  if(!supabase||item.read_at)return true;
  const readAt=new Date().toISOString();
  const {error}=await supabase.from('community_notifications').update({read_at:readAt}).eq('id',item.id).eq('recipient_id',userId).is('read_at',null);
  if(error){notify('Notification could not be marked as read: '+error.message);return false;}
  setItems(old=>old.map(x=>x.id===item.id?{...x,read_at:readAt}:x));
  onUnreadChange(Math.max(0,items.filter(x=>!x.read_at).length-1));
  return true;
 }
 async function open(item:Notification){
  if(!await markRead(item))return;
  if(item.kind==='message'&&item.conversation_id)onNavigate('messages',item.conversation_id);
  else if(item.kind==='follow')onNavigate('discover');
  else onNavigate('feed');
 }
 async function markAllRead(){
  if(!supabase)return;
  const readAt=new Date().toISOString();
  const {error}=await supabase.from('community_notifications').update({read_at:readAt}).eq('recipient_id',userId).is('read_at',null);
  if(error)notify('Notifications could not be marked as read: '+error.message);
  else{setItems(old=>old.map(x=>({...x,read_at:x.read_at||readAt})));onUnreadChange(0);}
 }
 const description=(item:Notification)=>item.kind==='follow'?'started following you':item.kind==='reaction'?'reacted to your post':item.kind==='comment'?'commented on your post':'sent you a private message';
 const kindLabel=(item:Notification)=>item.kind==='follow'?'FOLLOW':item.kind==='reaction'?'REACTION':item.kind==='comment'?'COMMENT':'MESSAGE';
 const filtered=useMemo(()=>filter==='unread'?items.filter(x=>!x.read_at):items,[items,filter]);
 const groups=useMemo(()=>{
  const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  const week=today-6*86400000;
  const buckets=[{label:'Today',items:[] as Notification[]},{label:'This week',items:[] as Notification[]},{label:'Earlier',items:[] as Notification[]}];
  filtered.forEach(item=>{const stamp=new Date(item.created_at).getTime();buckets[stamp>=today?0:stamp>=week?1:2].items.push(item);});
  return buckets.filter(group=>group.items.length);
 },[filtered]);
 return <section className="community-notifications">
  <div className="community-section-intro"><div><span className="eyebrow">YOUR WORDSMITH ACTIVITY</span><h3>Notifications</h3><p>New activity from the people and works in your circle.</p></div><button className="quiet" onClick={()=>void markAllRead()} disabled={!items.some(x=>!x.read_at)}><CheckCheck size={15}/> Mark all read</button></div>
  <div className="community-notification-toolbar" role="group" aria-label="Filter notifications">
   <div className="community-notification-filters"><button type="button" className={filter==='all'?'active':''} aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All <span>{items.length}</span></button><button type="button" className={filter==='unread'?'active':''} aria-pressed={filter==='unread'} onClick={()=>setFilter('unread')}>Unread <span>{items.filter(x=>!x.read_at).length}</span></button></div>
   <small>{items.filter(x=>!x.read_at).length?items.filter(x=>!x.read_at).length+' new':'You are all caught up'}</small>
  </div>
  {loading?<div className="community-loading"><span/><span/><span/></div>:filtered.length?<div className="community-notification-groups">{groups.map(group=><section className="community-notification-group" key={group.label}><h4>{group.label}</h4><div className="community-notification-list">{group.items.map(item=><article key={item.id} className={'community-notification-item'+(!item.read_at?' unread':'')}>
   <button type="button" className="community-notification-open" onClick={()=>void open(item)} aria-label={kindLabel(item)+': '+item.actorName+' '+description(item)}>
    {item.actorPhoto?<img src={item.actorPhoto} alt=""/>:<span className="community-member-avatar">{item.actorName.slice(0,1).toUpperCase()}</span>}
    <span className="community-notification-copy"><span className="community-notification-kind">{kindLabel(item)}</span><span><b>{item.actorName}</b> {description(item)}</span>{item.postBody&&item.kind!=='message'&&<small>{item.postBody.slice(0,110)}{item.postBody.length>110?'…':''}</small>}<time>{timeLabel(item.created_at)}</time></span>
   </button>
   <span className="community-notification-actions">{!item.read_at&&<><i aria-label="Unread"/><button type="button" onClick={()=>void markRead(item)} aria-label={'Mark notification from '+item.actorName+' as read'}>Mark read</button></>}</span>
  </article>)}</div></section>)}</div>:<div className="community-empty"><Bell size={25}/><h3>{filter==='unread'?'You have no unread notifications.':'All quiet here.'}</h3><p>{filter==='unread'?'Every notification has been read. You can switch to All to revisit earlier activity.':'New follows, reactions, comments and messages will appear here.'}</p></div>}
 </section>;
}

export default function Community({userId,isOwner,notify,onOpenWork,onlineMemberIds=[],initialTab='for-you',onTabChange,mode='community',onOpenDM,onOpenCommunity}:{userId:string;isOwner:boolean;notify:(message:string)=>void;onOpenWork:(work:{work_id:string;title:string;author:string;category:string;summary:string;body:string;cover:string;published_at:string})=>void;onlineMemberIds?:string[];initialTab?:'for-you'|'quotes';onTabChange?:(tab:'for-you'|'quotes')=>void;mode?:'community'|'dm';onOpenDM?:()=>void;onOpenCommunity?:()=>void}){
 const [section,setSection]=useState<Section>(mode==='dm'?'messages':initialTab==='quotes'?'quotes':'feed');
 const [unreadNotifications,setUnreadNotifications]=useState(0);
 const [unreadMessages,setUnreadMessages]=useState(0);
 const [initialConversationId,setInitialConversationId]=useState<string|null>(null);
 const loadUnreadNotifications=useCallback(async()=>{
  if(!supabase)return;
  const {count,error}=await supabase.from('community_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',userId).is('read_at',null);
  if(!error)setUnreadNotifications(count??0);
 },[userId]);
 const loadUnreadMessages=useCallback(async()=>{
  if(!supabase)return;
  const {data,error}=await supabase.from('community_conversations').select('id,last_message_at,last_message_sender_id').or('participant_one.eq.'+userId+',participant_two.eq.'+userId);
  if(error)return;
  const rows=data??[];
  if(!rows.length){setUnreadMessages(0);return;}
  const {data:reads}=await supabase.from('community_conversation_reads').select('conversation_id,last_read_at').eq('user_id',userId).in('conversation_id',rows.map(x=>x.id));
  const readMap=new Map((reads??[]).map(x=>[x.conversation_id,x.last_read_at]));
  const unread=rows.filter(row=>row.last_message_at&&row.last_message_sender_id!==userId&&(!readMap.get(row.id)||new Date(row.last_message_at)>new Date(readMap.get(row.id)!))).length;
  setUnreadMessages(unread);
 },[userId]);
 useEffect(()=>{
  void loadUnreadNotifications();
  void loadUnreadMessages();
  if(!supabase)return;
  const channel=supabase.channel('wordsmith-community-badges-'+userId)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'community_notifications',filter:'recipient_id=eq.'+userId},()=>void loadUnreadNotifications())
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'community_messages'},()=>void loadUnreadMessages())
   .subscribe();
  return()=>{void supabase?.removeChannel(channel);};
 },[userId,loadUnreadNotifications,loadUnreadMessages]);
 const changeSection=useCallback((next:Section)=>{setSection(next);if(next==='quotes')onTabChange?.('quotes');else if(next==='feed')onTabChange?.('for-you');window.scrollTo({top:0,behavior:'smooth'});},[onTabChange]);
 const clearInitialConversation=useCallback(()=>setInitialConversationId(null),[]);
 const goDiscover=useCallback(()=>changeSection('discover'),[changeSection]);
 const refreshUnreadNotifications=useCallback(()=>{void loadUnreadNotifications();},[loadUnreadNotifications]);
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
  if(onOpenDM){onOpenDM();return;}
  setInitialConversationId(conversationId);
  changeSection('messages');
 };
 const nav=mode==='dm'?[{id:'messages' as const,label:'DM',icon:MessageCircle}]:[{id:'feed' as const,label:'Feed',icon:BookOpen},{id:'discover' as const,label:'Discover',icon:Compass},{id:'notifications' as const,label:'Notifications',icon:Bell},{id:'quotes' as const,label:'Shared passages',icon:PenLine}];
 return <section className={'community-redesign'+(mode==='dm'?' community-dm-portal':'')} aria-label={mode==='dm'?'WORDSMITH Direct Messages':'WORDSMITH Community'}>
  {mode!=='dm'&&<nav className="community-primary-tabs" aria-label="Community destinations">{nav.map(item=>{const Icon=item.icon;const count=item.id==='messages'?unreadMessages:item.id==='notifications'?unreadNotifications:0;const label=item.id==='quotes'?'Passages':item.label;const active=section===item.id;return <button key={item.id} id={'community-tab-'+item.id} type="button" aria-current={active?'page':undefined} aria-label={item.id==='quotes'?'Shared passages':item.label} title={item.id==='quotes'?'Shared passages':item.label} className={active?'active':''} onClick={()=>changeSection(item.id)}><Icon size={17}/><span>{label}</span>{count>0&&<i aria-label={count+' unread'}>{count>99?'99+':count}</i>}</button>;})}</nav>}
  <section id="community-workspace" className={'community-workspace community-workspace-'+section} aria-label={mode==='dm'?'Direct Messages':nav.find(item=>item.id===section)?.label||'Community feed'} key={section}>
   {section==='feed'&&<CommunityFeed userId={userId} isOwner={isOwner} notify={notify} onOpenWork={onOpenWork} initialTab="for-you"/>}
   {section==='discover'&&<CommunityDiscover userId={userId} notify={notify} onMessage={startMessage} onlineMemberIds={onlineMemberIds}/>}
   {section==='messages'&&<CommunityInbox userId={userId} notify={notify} initialConversationId={initialConversationId} onUnreadChange={setUnreadMessages} onConversationOpened={clearInitialConversation} onFindMember={()=>onOpenCommunity?.()} onNotificationRead={refreshUnreadNotifications} onlineMemberIds={onlineMemberIds} />}
   {section==='notifications'&&<CommunityNotifications userId={userId} notify={notify} onNavigate={(next,conversationId)=>{if(conversationId)setInitialConversationId(conversationId);changeSection(next);}} onUnreadChange={setUnreadNotifications}/>}
   {section==='quotes'&&<section className="community-shared-passages"><div className="community-section-intro"><div><span className="eyebrow">FROM THE READING ROOM</span><h3>Shared passages</h3><p>Lines and passages readers have chosen to share from published works.</p></div></div><QuoteWall notify={notify} onOpenWork={onOpenWork}/></section>}
  </section>
 </section>;
}
