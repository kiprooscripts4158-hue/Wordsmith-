import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, Feather, UserRound, UserPlus, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

type PublicWork={work_id:string;title:string;category:string;author:string;summary:string;body:string;cover:string;published_at:string};
type PublicProfile={user_id:string;name:string;bio:string;interests:string;photo:string};

export default function AuthorProfile({authorName,userId,onClose,onOpenWork,onSignIn,notify}:{authorName:string;userId:string|null;onClose:()=>void;onOpenWork:(work:PublicWork)=>void;onSignIn:()=>void;notify:(message:string)=>void}){
 const [profile,setProfile]=useState<PublicProfile|null>(null);
 const [works,setWorks]=useState<PublicWork[]>([]);
 const [following,setFollowing]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  const [profileResult,worksResult]=await Promise.all([
   supabase.from('profiles').select('user_id,name,bio,interests,photo').eq('name',authorName).limit(1).maybeSingle(),
   supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at').eq('author',authorName).order('published_at',{ascending:false}).limit(100)
  ]);
  if(profileResult.error)notify('The public author profile could not be loaded: '+profileResult.error.message);
  else setProfile(profileResult.data as PublicProfile|null);
  if(worksResult.error)notify('The author bibliography could not be loaded: '+worksResult.error.message);
  else setWorks((worksResult.data??[]) as PublicWork[]);
  setLoading(false);
 },[authorName,notify]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  let alive=true;
  if(!supabase||!userId||!profile?.user_id){setFollowing(false);return;}
  supabase.from('community_follows').select('followed_id').eq('follower_id',userId).eq('followed_id',profile.user_id).maybeSingle().then(({data,error})=>{if(!alive)return;if(error)notify('Follow status could not be checked: '+error.message);else setFollowing(Boolean(data));});
  return()=>{alive=false;};
 },[userId,profile?.user_id,notify]);
 async function toggleFollow(){
  if(!userId){onSignIn();return;}
  if(!supabase||!profile||busy)return;
  if(profile.user_id===userId)return;
  setBusy(true);
  const result=following
   ?await supabase.from('community_follows').delete().eq('follower_id',userId).eq('followed_id',profile.user_id)
   :await supabase.from('community_follows').insert({follower_id:userId,followed_id:profile.user_id});
  if(result.error)notify('This writer could not be '+(following?'unfollowed: ':'followed: ')+result.error.message);
  else{setFollowing(!following);notify(following?'You unfollowed '+authorName+'.':'You are now following '+authorName+'. Their community posts will appear in your Following feed.');}
  setBusy(false);
 }
 useEffect(()=>{const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[onClose]);
 return <div className="author-profile-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
  <section className="author-profile-panel" role="dialog" aria-modal="true" aria-labelledby="author-profile-title">
   <header className="author-profile-toolbar"><button type="button" className="quiet" onClick={onClose}><ArrowLeft size={16}/> Back to reading</button><span>WORDSMITH · AUTHOR PAGE</span></header>
   <div className="author-profile-hero">
    <div className="author-profile-avatar">{profile?.photo?<img src={profile.photo} alt={authorName}/>:<UserRound size={34}/>}</div>
    <div className="author-profile-heading"><span className="eyebrow">CONTRIBUTOR</span><h2 id="author-profile-title">{profile?.name||authorName}</h2><p>{profile?.interests||'Writer · WORDSMITH contributor'}</p></div>
    {profile&&userId!==profile.user_id&&<button type="button" className={following?'author-follow-button following':'author-follow-button'} onClick={()=>void toggleFollow()} disabled={busy}>{following?<UserCheck size={15}/>:<UserPlus size={15}/>} {following?'Following':'Follow writer'}</button>}
    {!userId&&profile&&<button type="button" className="author-follow-button" onClick={onSignIn}><UserPlus size={15}/> Sign in to follow</button>}
   </div>
   {profile?.bio&&<p className="author-profile-bio">{profile.bio}</p>}
   <div className="author-profile-section-head"><div><span className="eyebrow">THE BODY OF WORK</span><h3>Published writing</h3></div><span>{works.length} {works.length===1?'work':'works'}</span></div>
   {loading?<p className="muted" role="status">Gathering the published bibliography…</p>:works.length?<div className="author-work-list">{works.map(work=><article className="author-work-item" key={work.work_id}>
    <button type="button" className="author-work-cover" onClick={()=>onOpenWork(work)} aria-label={'Read '+work.title}>{work.cover?<img src={work.cover} alt=""/>:<BookOpen size={22}/>}</button>
    <div className="author-work-copy"><span>{work.category}</span><h4>{work.title}</h4>{work.summary&&<p>{work.summary}</p>}<small><CalendarDays size={12}/> Published {new Date(work.published_at).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</small></div>
    <button type="button" className="author-work-open" onClick={()=>onOpenWork(work)}>Read <span>↗</span></button>
   </article>)}</div>:<div className="author-profile-empty"><Feather size={24}/><h3>The next chapter is still coming.</h3><p>No published works by this author are currently listed in the public catalogue.</p></div>}
  </section>
 </div>;
}
