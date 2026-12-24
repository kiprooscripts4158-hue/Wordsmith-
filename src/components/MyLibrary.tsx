import { useCallback, useEffect, useState } from 'react';
import { Bookmark, BookOpen, CalendarDays, Feather, Trash2, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ContinueReading from './ContinueReading';

type Work = { work_id:string; title:string; author:string; category:string; summary:string; body:string; cover:string; published_at:string; writer_id?:string };
type FollowedAuthor = { user_id:string; name:string; photo:string; bio:string; interests:string };

export default function MyLibrary({userId,notify,onOpenWork,onOpenAuthor}:{userId:string;notify:(message:string)=>void;onOpenWork:(work:Work)=>void;onOpenAuthor:(name:string)=>void}){
 const [saved,setSaved]=useState<Work[]>([]);
 const [loading,setLoading]=useState(true);
 const [followedAuthors,setFollowedAuthors]=useState<FollowedAuthor[]>([]);
 const [followingWorks,setFollowingWorks]=useState<Work[]>([]);
 const [followingLoading,setFollowingLoading]=useState(true);

 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  try{
   const {data:marks,error}=await supabase.from('marks').select('work_id').eq('user_id',userId).eq('kind','save');
   if(error)throw error;
   const ids=[...new Set((marks??[]).map(row=>row.work_id as string))];
   if(!ids.length){setSaved([]);return;}
   const {data:works,error:worksError}=await supabase.from('published_works').select('work_id,title,author,category,summary,body,cover,published_at').in('work_id',ids);
   if(worksError)throw worksError;
   const byId=new Map<string,Work>(((works??[]) as Work[]).map(work=>[work.work_id,work] as [string,Work]));
   setSaved(ids.map(id=>byId.get(id)).filter(Boolean) as Work[]);
  }catch(error){notify(error instanceof Error?'Your saved library could not load: '+error.message:'Your saved library could not load.');}
  finally{setLoading(false);}
 },[userId,notify]);

 const loadFollowing=useCallback(async()=>{
  if(!supabase){setFollowingLoading(false);return;}
  setFollowingLoading(true);
  try{
   const {data:follows,error}=await supabase.from('community_follows').select('followed_id').eq('follower_id',userId).order('created_at',{ascending:false});
   if(error)throw error;
   const ids=[...new Set((follows??[]).map(row=>row.followed_id as string))];
   if(!ids.length){setFollowedAuthors([]);setFollowingWorks([]);return;}
   const [profilesResult,worksResult]=await Promise.all([
    supabase.from('profiles').select('user_id,name,photo,bio,interests').in('user_id',ids),
    supabase.from('published_works').select('work_id,title,author,category,summary,body,cover,published_at,writer_id').in('writer_id',ids).order('published_at',{ascending:false}).limit(60)
   ]);
   if(profilesResult.error)throw profilesResult.error;
   if(worksResult.error)throw worksResult.error;
   const profiles=new Map<string,FollowedAuthor>(((profilesResult.data??[]) as FollowedAuthor[]).map(profile=>[profile.user_id,profile] as [string,FollowedAuthor]));
   setFollowedAuthors(ids.map(id=>profiles.get(id)).filter(Boolean) as FollowedAuthor[]);
   setFollowingWorks((worksResult.data??[]) as Work[]);
  }catch(error){notify(error instanceof Error?'Your Following shelf could not load: '+error.message:'Your Following shelf could not load.');}
  finally{setFollowingLoading(false);}
 },[userId,notify]);

 useEffect(()=>{void load();void loadFollowing();},[load,loadFollowing]);

 async function remove(work:Work){
  if(!supabase)return;
  const {error}=await supabase.from('marks').delete().eq('user_id',userId).eq('work_id',work.work_id).eq('kind','save');
  if(error)notify('This bookmark could not be removed: '+error.message);
  else setSaved(current=>current.filter(item=>item.work_id!==work.work_id));
 }

 return <div className="my-library-portal">
  <ContinueReading userId={userId} notify={notify} onOpenWork={onOpenWork}/>
  <section className="following-reading-feed">
   <div className="following-feed-heading"><div><span className="eyebrow">YOUR READING NETWORK</span><h3>From writers you follow</h3><p>New published work from the writers you chose to keep up with.</p></div><span>{followedAuthors.length} {followedAuthors.length===1?'writer':'writers'}</span></div>
   {followingLoading?<p className="muted" role="status">Checking the writers you follow…</p>:followedAuthors.length?<>
    <div className="following-author-strip">{followedAuthors.map(author=><button type="button" className="following-author-chip" key={author.user_id} onClick={()=>onOpenAuthor(author.name)}><span className="following-author-avatar">{author.photo?<img src={author.photo} alt=""/>:<UserRound size={17}/>}</span><span>{author.name}</span><b>↗</b></button>)}</div>
    {followingWorks.length?<div className="following-work-list">{followingWorks.map(work=><article className="following-work-card" key={work.work_id}>
     <button type="button" className="following-work-cover" onClick={()=>onOpenWork(work)} aria-label={'Read '+work.title}>{work.cover?<img src={work.cover} alt=""/>:<BookOpen size={22}/>}</button>
     <div className="following-work-copy"><span>{work.category}</span><h4>{work.title}</h4><p>by <button type="button" onClick={()=>onOpenAuthor(work.author)}>{work.author}</button></p>{work.summary&&<small>{work.summary}</small>}<div><CalendarDays size={12}/> Published {new Date(work.published_at).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</div></div>
     <button type="button" className="following-work-open" onClick={()=>onOpenWork(work)}>Read <span>↗</span></button>
    </article>)}</div>:<div className="following-feed-empty"><Feather size={21}/><p>The writers you follow have not published new work here yet. Their community posts are available in the Following feed.</p></div>}
   </>:<div className="following-feed-empty"><Feather size={22}/><h4>Your reading network starts with a writer.</h4><p>Open a published work, select its author, then choose Follow writer. Their new publications will appear here.</p></div>}
  </section>
  <section className="saved-library">
   <div className="saved-library-heading"><div><span className="eyebrow">KEPT CLOSE</span><h3>Saved works</h3><p>Books and pieces you have bookmarked for later.</p></div><span className="saved-library-count">{saved.length} saved</span></div>
   {loading?<p className="muted" role="status">Gathering your saved works…</p>:saved.length?<div className="saved-library-list">{saved.map(work=><article className="saved-library-item" key={work.work_id}>
    <button className="saved-library-cover" onClick={()=>onOpenWork(work)} aria-label={'Read '+work.title}>{work.cover?<img src={work.cover} alt=""/>:<span><BookOpen size={24}/></span>}</button>
    <div className="saved-library-copy"><small>{work.category}</small><h4>{work.title}</h4><p>by {work.author}</p>{work.summary&&<span>{work.summary}</span>}<button className="saved-library-open" onClick={()=>onOpenWork(work)}>Open work <b>→</b></button></div>
    <button className="saved-library-remove" onClick={()=>remove(work)} aria-label={'Remove '+work.title+' from saved works'} title="Remove bookmark"><Trash2 size={15}/></button>
   </article>)}</div>:<div className="empty saved-library-empty"><Bookmark size={25}/><h3>Your saved shelf is waiting.</h3><p>Bookmark a poem, story or play while reading and it will appear here.</p></div>}
  </section>
 </div>;
}
