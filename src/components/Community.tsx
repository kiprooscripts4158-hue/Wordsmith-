import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Compass, PenLine, Search, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import CommunityFeed from './CommunityFeed';
import QuoteWall from './QuoteWall';

type Section='feed'|'discover'|'quotes';
type Profile={user_id:string;name:string;bio:string;interests:string;photo:string;show_name:boolean};
const timeLabel=(value:string)=>{const date=new Date(value);const now=Date.now();const diff=Math.max(0,now-date.getTime());if(diff<60000)return 'Just now';if(diff<3600000)return Math.floor(diff/60000)+'m';if(diff<86400000)return Math.floor(diff/3600000)+'h';if(diff<604800000)return Math.floor(diff/86400000)+'d';return date.toLocaleDateString();};
const displayName=(profile:Profile|undefined)=>!profile?'WORDSMITH member':profile.show_name===false?'Reader':profile.name||'WORDSMITH member';

function CommunityDiscover({userId,notify,onlineMemberIds}:{userId:string;notify:(message:string)=>void;onlineMemberIds:string[]}){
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
   <div className="community-member-actions"><button className="quiet" onClick={()=>void toggleFollow(member)} disabled={busy===member.user_id}>{busy===member.user_id?'Saving…':following.includes(member.user_id)?'Following':'Follow'}</button></div>
  </article>)}</div>:<div className="community-empty"><Users size={25}/><h3>{search?'No members match that search.':'Your circle is taking shape.'}</h3><p>{search?'Try another name or interest.':'New members with public profiles will appear here.'}</p></div>}
 </section>;
}

export default function Community({userId,isOwner,notify,onOpenWork,onlineMemberIds=[],initialTab='for-you',onTabChange}:{userId:string;isOwner:boolean;notify:(message:string)=>void;onOpenWork:(work:{work_id:string;title:string;author:string;category:string;summary:string;body:string;cover:string;published_at:string})=>void;onlineMemberIds?:string[];initialTab?:'for-you'|'quotes';onTabChange?:(tab:'for-you'|'quotes')=>void}){
 const [section,setSection]=useState<Section>(initialTab==='quotes'?'quotes':'feed');
 const changeSection=useCallback((next:Section)=>{setSection(next);if(next==='quotes')onTabChange?.('quotes');else if(next==='feed')onTabChange?.('for-you');window.scrollTo({top:0,behavior:'smooth'});},[onTabChange]);
 const nav=[{id:'feed' as const,label:'Feed',icon:BookOpen},{id:'discover' as const,label:'Discover',icon:Compass},{id:'quotes' as const,label:'Shared passages',icon:PenLine}];
 return <section className="community-redesign" aria-label="WORDSMITH Community">
  <nav className="community-primary-tabs" aria-label="Community destinations">{nav.map(item=>{const Icon=item.icon;const label=item.id==='quotes'?'Passages':item.label;const active=section===item.id;return <button key={item.id} id={'community-tab-'+item.id} type="button" aria-current={active?'page':undefined} aria-label={item.id==='quotes'?'Shared passages':item.label} title={item.id==='quotes'?'Shared passages':item.label} className={active?'active':''} onClick={()=>changeSection(item.id)}><Icon size={17}/><span>{label}</span></button>;})}</nav>
  <section id="community-workspace" className={'community-workspace community-workspace-'+section} aria-label={nav.find(item=>item.id===section)?.label||'Community feed'} key={section}>
   {section==='feed'&&<CommunityFeed userId={userId} isOwner={isOwner} notify={notify} onOpenWork={onOpenWork} initialTab="for-you"/>}
   {section==='discover'&&<CommunityDiscover userId={userId} notify={notify} onlineMemberIds={onlineMemberIds}/>}
   {section==='quotes'&&<section className="community-shared-passages"><div className="community-section-intro"><div><span className="eyebrow">FROM THE READING ROOM</span><h3>Shared passages</h3><p>Lines and passages readers have chosen to share from published works.</p></div></div><QuoteWall notify={notify} onOpenWork={onOpenWork}/></section>}
  </section>
 </section>;
}
