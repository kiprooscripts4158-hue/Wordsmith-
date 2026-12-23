import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Megaphone } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Work={work_id:string;title:string;author:string;category:string;summary:string;body:string;cover:string;published_at:string};
type Post={id:string;campaign_id:string;persona_id:string;work_id:string;headline:string;body:string;created_at:string};
type Campaign={id:string;title:string;featured_work_id:string|null};
type Persona={id:string;display_name:string;bio:string;disclosure_label:string};
type Card=Post&{campaign:Campaign|null;persona:Persona|null;work:Work|null};

function sessionId(){
 try{
  const key='wordsmith-promotion-session';
  let id=sessionStorage.getItem(key);
  if(!id){id=crypto.randomUUID();sessionStorage.setItem(key,id);}
  return id;
 }catch{return crypto.randomUUID();}
}

export default function PromotionSpotlight({notify,onOpenWork}:{notify:(message:string)=>void;onOpenWork:(work:Work)=>void}){
 const [cards,setCards]=useState<Card[]>([]);
 const [loading,setLoading]=useState(true);

 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  setLoading(true);
  try{
   const {data,error}=await supabase.from('promotion_posts').select('id,campaign_id,persona_id,work_id,headline,body,created_at').eq('published',true).order('created_at',{ascending:false}).limit(8);
   if(error)throw error;
   const posts=(data??[]) as Post[];
   if(!posts.length){setCards([]);return;}
   const campaignIds=[...new Set(posts.map(post=>post.campaign_id))];
   const personaIds=[...new Set(posts.map(post=>post.persona_id))];
   const [campaignRes,personaRes]=await Promise.all([
    supabase.from('promotion_campaigns').select('id,title,featured_work_id').in('id',campaignIds),
    supabase.from('promotional_personas').select('id,display_name,bio,disclosure_label').in('id',personaIds)
   ]);
   if(campaignRes.error)throw campaignRes.error;
   if(personaRes.error)throw personaRes.error;
   const workIds=[...new Set([...posts.map(post=>post.work_id),...((campaignRes.data??[]) as Campaign[]).map(campaign=>campaign.featured_work_id).filter((id):id is string=>Boolean(id))])];
   const workRes=await supabase.from('published_works').select('work_id,title,author,category,summary,body,cover,published_at').in('work_id',workIds);
   if(workRes.error)throw workRes.error;
   const campaignMap=new Map<string,Campaign>(((campaignRes.data??[]) as Campaign[]).map(item=>[item.id,item] as [string,Campaign]));
   const personaMap=new Map<string,Persona>(((personaRes.data??[]) as Persona[]).map(item=>[item.id,item] as [string,Persona]));
   const workMap=new Map<string,Work>(((workRes.data??[]) as Work[]).map(item=>[item.work_id,item] as [string,Work]));
   const mapped=posts.map(post=>{const campaign=campaignMap.get(post.campaign_id)||null;const featuredWorkId=campaign?.featured_work_id||post.work_id;return {...post,campaign,persona:personaMap.get(post.persona_id)||null,work:workMap.get(featuredWorkId)||null};}).filter(item=>item.campaign&&item.persona&&item.work) as Card[];
   setCards(mapped);

  }catch(error){notify(error instanceof Error?error.message:'Promotions could not load.');}
  finally{setLoading(false);}
 },[notify]);

 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  const client=supabase;
  if(!cards.length||!client||typeof IntersectionObserver==='undefined')return;
  const seenKey='wordsmith-promotion-views';
  let seen=new Set<string>();
  try{seen=new Set(JSON.parse(sessionStorage.getItem(seenKey)||'[]') as string[]);}catch{}
  const cardMap=new Map(cards.map(item=>[item.id,item] as [string,Card]));
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const id=(entry.target as HTMLElement).dataset.promotionId;
    const item=id?cardMap.get(id):undefined;
    if(item&&!seen.has(item.id)){
     seen.add(item.id);
     try{sessionStorage.setItem(seenKey,JSON.stringify([...seen]));}catch{}
     void client.from('promotion_events').insert({post_id:item.id,campaign_id:item.campaign_id,event_type:'view',session_id:sessionId()});
    }
    observer.unobserve(entry.target);
   }
  },{threshold:0.5});
  document.querySelectorAll<HTMLElement>('.promotion-card[data-promotion-id]').forEach(element=>observer.observe(element));
  return()=>observer.disconnect();
 },[cards]);

 async function openPromotion(item:Card){
  if(supabase){try{await supabase.from('promotion_events').insert({post_id:item.id,campaign_id:item.campaign_id,event_type:'click',session_id:sessionId()});}catch{/* Analytics are optional. */}}
  if(item.work)onOpenWork(item.work);
 }

 if(loading||!cards.length)return null;
 return <section id="promotions" className="promotion-spotlight section"><div className="promotion-heading"><div><span className="eyebrow">EDITORIAL SPOTLIGHT</span><h2>Promoted <em>Stories.</em></h2><p>Discover selected WORDSMITH works through our fictional promotional characters.</p></div><span className="promotion-mark"><Megaphone size={15}/> PROMOTIONAL CONTENT</span></div><p className="promotion-disclosure">These are fictional promotional personas created by WORDSMITH. They are not readers, reviewers or community members, and their posts are not customer testimonials.</p><div className="promotion-grid">{cards.map(item=><article className="promotion-card" data-promotion-id={item.id} key={item.id}><div className="promotion-card-label"><span>WORDSMITH PROMOTION</span><span>{item.persona?.disclosure_label}</span></div><div className="promotion-persona"><b>{item.persona?.display_name}</b><small>{item.persona?.bio}</small></div><h3>{item.headline}</h3><p className="promotion-copy">{item.body}</p>{item.work&&<div className="promotion-work">{item.work.cover?<img src={item.work.cover} alt=""/>:<div className="promotion-cover-placeholder"/>}<div><small>{item.work.category}</small><b>{item.work.title}</b><span>by {item.work.author}</span></div></div>}<button onClick={()=>openPromotion(item)}>Read the work <ArrowUpRight size={14}/></button></article>)}</div></section>;
}
