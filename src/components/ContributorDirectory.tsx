import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, UserPlus, Users, BookOpen, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Contributor = { user_id:string; name:string; bio:string; interests:string; photo:string; show_name:boolean };
type PublishedWork = { work_id:string; writer_id:string|null; title:string; category:string; author:string; summary:string; body:string; cover:string; published_at:string };
type ContributorCard = Contributor & { works:PublishedWork[]; following:boolean };

export default function ContributorDirectory({userId,notify,onOpenWork,refreshKey=0}:{userId?:string|null;notify:(message:string)=>void;onOpenWork:(work:PublishedWork)=>void;refreshKey?:number}){
 const [contributors,setContributors]=useState<ContributorCard[]>([]);
 const [loading,setLoading]=useState(true);
 const [search,setSearch]=useState('');
 const [busyId,setBusyId]=useState('');

 const loadDirectory=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  try{
   const [profileRes,workRes]=await Promise.all([
    supabase.from('profiles').select('user_id,name,bio,interests,photo,show_name').order('name').limit(200),
    supabase.from('published_works').select('work_id,writer_id,title,category,author,summary,body,cover,published_at').order('published_at',{ascending:false}).limit(500)
   ]);
   if(profileRes.error)throw profileRes.error;
   if(workRes.error)throw workRes.error;
   const profiles=(profileRes.data??[]) as Contributor[];
   const works=(workRes.data??[]) as PublishedWork[];
   const followed=userId?await supabase.from('community_follows').select('followed_id').eq('follower_id',userId):{data:[],error:null};
   if(followed.error)throw followed.error;
   const followedIds=new Set((followed.data??[]).map(x=>x.followed_id));
   const cards=profiles.map(profile=>({...profile,works:works.filter(work=>work.writer_id===profile.user_id||(!work.writer_id&&work.author.trim().toLowerCase()===profile.name.trim().toLowerCase())),following:followedIds.has(profile.user_id)}))
    .filter(profile=>profile.show_name!==false&&(profile.bio.trim()||profile.photo||profile.works.length>0))
    .sort((a,b)=>b.works.length-a.works.length||a.name.localeCompare(b.name));
   setContributors(cards);
  }catch(error){notify(error instanceof Error?error.message:'Contributor profiles could not be loaded.');}
  finally{setLoading(false);}
 },[userId,notify,refreshKey]);

 useEffect(()=>{void loadDirectory();},[loadDirectory]);

 const filtered=useMemo(()=>{
  const q=search.trim().toLowerCase();
  if(!q)return contributors;
  return contributors.filter(person=>[person.name,person.bio,person.interests].join(' ').toLowerCase().includes(q)||person.works.some(work=>(work.title+' '+work.category).toLowerCase().includes(q)));
 },[contributors,search]);

 async function toggleFollow(person:ContributorCard){
  if(!supabase||!userId||person.user_id===userId)return;
  setBusyId(person.user_id);
  try{
   const {error}=person.following
    ?await supabase.from('community_follows').delete().eq('follower_id',userId).eq('followed_id',person.user_id)
    :await supabase.from('community_follows').insert({follower_id:userId,followed_id:person.user_id});
   if(error)notify('Follow action failed: '+error.message);
   else setContributors(old=>old.map(item=>item.user_id===person.user_id?{...item,following:!person.following}:item));
  }catch(error){notify(error instanceof Error?error.message:'Follow action failed.');}
  finally{setBusyId('');}
 }

 return <section id="writers" className="contributors-room section">
  <div className="contributors-heading"><div><span className="eyebrow">THE PEOPLE BEHIND THE PAGES</span><h2>Meet the <em>contributors.</em></h2><p>Find writers by name, literary interests or the work they have shared.</p></div><div className="contributors-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search writers and works"/></div></div>
  {loading?<div className="contributors-loading"><span/><span/><span/></div>:filtered.length?<div className="contributors-grid">{filtered.map(person=><article className="contributor-card" key={person.user_id}><div className="contributor-top"><div className="contributor-avatar">{person.photo?<img src={person.photo} alt=""/>:<span>{person.name.slice(0,1).toUpperCase()}</span>}</div><div className="contributor-identity"><h3>{person.name}</h3><small>{person.works.length?person.works.length+' published '+(person.works.length===1?'work':'works'):'WORDSMITH contributor'}</small></div>{userId&&person.user_id!==userId&&<button className={person.following?'contributor-follow following':'contributor-follow'} onClick={()=>toggleFollow(person)} disabled={busyId===person.user_id}>{person.following?'Following':<><UserPlus size={13}/> Follow</>}</button>}</div>{person.bio&&<p className="contributor-bio">{person.bio}</p>}{person.interests&&<div className="contributor-interests">{person.interests.split(',').map(tag=>tag.trim()).filter(Boolean).slice(0,5).map(tag=><span key={tag}>{tag}</span>)}</div>}{person.works.length>0?<div className="contributor-works"><span className="eyebrow">PUBLISHED WORKS</span>{person.works.slice(0,3).map(work=><button key={work.work_id} onClick={()=>onOpenWork(work)}><div><b>{work.title}</b><small>{work.category}</small></div><ArrowRight size={14}/></button>)}</div>:<div className="contributor-new-writer"><BookOpen size={14}/> Profile ready for a first publication.</div>}</article>)}</div>:<div className="contributors-empty"><Users size={27}/><h3>{search?'No contributors match that search.':'The contributor directory is taking shape.'}</h3><p>{search?'Try a different name, interest or title.':'Writers who complete a public profile will appear here.'}</p></div>}
 </section>;
}
