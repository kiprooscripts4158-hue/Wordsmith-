import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, BarChart3, Megaphone, Plus, ShieldAlert, Trash2, Users, BookOpen, CalendarDays } from 'lucide-react';
import { supabase } from '../lib/supabase';
import WordsmithConfirmDialog from './WordsmithConfirmDialog';

type Campaign={id:string;title:string;objective:string;status:'draft'|'active'|'paused'|'completed';starts_at:string|null;ends_at:string|null;featured_work_id:string|null;created_at:string};
type Persona={id:string;display_name:string;bio:string;avatar_url:string;persona_type:string;disclosure_label:string;active:boolean;created_at:string};
type Post={id:string;campaign_id:string;persona_id:string;work_id:string;headline:string;body:string;published:boolean;created_at:string};
type Work={work_id:string;title:string;author:string;cover:string};
type Analytics={campaign_id:string;post_id:string;views:number;clicks:number;last_event_at:string|null};
type PromotionEvent={campaign_id:string;post_id:string;event_type:'view'|'click';session_id:string;created_at:string};
type ActivityRow={id:number;entity_type:string;entity_id:string;action:string;summary:string;created_at:string};
type PanelTab='campaigns'|'personas'|'posts'|'analytics'|'activity';

export default function ForbiddenPanel({notify}:{notify:(message:string)=>void}){
 const [tab,setTab]=useState<PanelTab>('campaigns');
 const [campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [personas,setPersonas]=useState<Persona[]>([]);
 const [posts,setPosts]=useState<Post[]>([]);
 const [works,setWorks]=useState<Work[]>([]);
 const [analytics,setAnalytics]=useState<Analytics[]>([]);
 const [activity,setActivity]=useState<ActivityRow[]>([]);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState('');
 const [busy,setBusy]=useState('');
 const [confirmation,setConfirmation]=useState<{title:string;message:string;confirmLabel:string;onConfirm:()=>Promise<void>}|null>(null),[confirmationBusy,setConfirmationBusy]=useState(false);
 const [campaignTitle,setCampaignTitle]=useState('');
 const [campaignObjective,setCampaignObjective]=useState('');
 const [campaignStatus,setCampaignStatus]=useState<'draft'|'active'>('draft');
 const [featuredWork,setFeaturedWork]=useState('');
 const [startsAt,setStartsAt]=useState('');
 const [endsAt,setEndsAt]=useState('');
 const [personaName,setPersonaName]=useState('');
 const [personaBio,setPersonaBio]=useState('');
 const [personaAvatar,setPersonaAvatar]=useState('');
 const [postCampaign,setPostCampaign]=useState('');
 const [postPersona,setPostPersona]=useState('');
 const [postWork,setPostWork]=useState('');
 const [postHeadline,setPostHeadline]=useState('');
 const [postBody,setPostBody]=useState('');
 const [publishNow,setPublishNow]=useState(false);

 const load=useCallback(async()=>{
  if(!supabase){setLoadError('The owner tools are not connected to the data service. Your saved records have not been changed.');setLoading(false);return;}
  setLoading(true);
  setLoadError('');
  try{
   const [c,p,po,w,a,h]=await Promise.all([
    supabase.from('promotion_campaigns').select('*').order('created_at',{ascending:false}),
    supabase.from('promotional_personas').select('*').order('created_at',{ascending:false}),
    supabase.from('promotion_posts').select('*').order('created_at',{ascending:false}),
    supabase.from('published_works').select('work_id,title,author,cover').order('published_at',{ascending:false}),
    supabase.from('promotion_events').select('campaign_id,post_id,event_type,session_id,created_at'),
    supabase.from('promotion_activity').select('*').order('created_at',{ascending:false}).limit(100)
   ]);
   for(const result of [c,p,po,w,a,h])if(result.error)throw result.error;
   setCampaigns((c.data??[]) as Campaign[]);
   setPersonas((p.data??[]) as Persona[]);
   setPosts((po.data??[]) as Post[]);
   setWorks((w.data??[]) as Work[]);
   const eventRows=(a.data??[]) as PromotionEvent[];
   const aggregated=new Map<string,Analytics>();
   const seenEvents=new Set<string>();
   for(const event of eventRows){
    const eventKey=event.post_id+':'+event.event_type+':'+event.session_id;
    if(seenEvents.has(eventKey))continue;
    seenEvents.add(eventKey);
    const row=aggregated.get(event.post_id)??{campaign_id:event.campaign_id,post_id:event.post_id,views:0,clicks:0,last_event_at:null};
    if(event.event_type==='view')row.views+=1;
    else if(event.event_type==='click')row.clicks+=1;
    if(!row.last_event_at||event.created_at>row.last_event_at)row.last_event_at=event.created_at;
    aggregated.set(event.post_id,row);
   }
   setAnalytics([...aggregated.values()]);
   setActivity((h.data??[]) as ActivityRow[]);
  }catch(error){const message=error instanceof Error?error.message:'The owner panel could not load. Try again.';setLoadError(message);notify(message);}
  finally{setLoading(false);}
 },[notify]);

 useEffect(()=>{void load();},[load]);

 const campaignMap=useMemo(()=>new Map(campaigns.map(item=>[item.id,item.title])),[campaigns]);
 const personaMap=useMemo(()=>new Map(personas.map(item=>[item.id,item.display_name])),[personas]);
 const workMap=useMemo(()=>new Map(works.map(item=>[item.work_id,item.title])),[works]);
 const stats=useMemo(()=>new Map(analytics.map(item=>[item.post_id,{views:Number(item.views)||0,clicks:Number(item.clicks)||0}])),[analytics]);
 const totals=useMemo(()=>analytics.reduce((acc,item)=>({views:acc.views+(Number(item.views)||0),clicks:acc.clicks+(Number(item.clicks)||0)}),{views:0,clicks:0}),[analytics]);

 async function createCampaign(event:React.FormEvent){
  event.preventDefault();if(!supabase||!campaignTitle.trim())return;
  setBusy('campaign');
  const {error}=await supabase.from('promotion_campaigns').insert({title:campaignTitle.trim(),objective:campaignObjective.trim(),status:campaignStatus,featured_work_id:featuredWork||null,starts_at:startsAt?new Date(startsAt+'T00:00:00Z').toISOString():null,ends_at:endsAt?new Date(endsAt+'T23:59:59Z').toISOString():null});
  if(error)notify('Campaign could not be created: '+error.message);
  else{setCampaignTitle('');setCampaignObjective('');setFeaturedWork('');setStartsAt('');setEndsAt('');setCampaignStatus('draft');notify('Campaign created.');await load();}
  setBusy('');
 }

 async function createPersona(event:React.FormEvent){
  event.preventDefault();if(!supabase||!personaName.trim())return;
  setBusy('persona');
  const {error}=await supabase.from('promotional_personas').insert({display_name:personaName.trim(),bio:personaBio.trim(),avatar_url:personaAvatar.trim(),persona_type:'fictional_promotional',disclosure_label:'Promotional persona',active:true});
  if(error)notify('Persona could not be created: '+error.message);
  else{setPersonaName('');setPersonaBio('');setPersonaAvatar('');notify('Fictional promotional persona created.');await load();}
  setBusy('');
 }

 async function createPost(event:React.FormEvent){
  event.preventDefault();if(!supabase||!postCampaign||!postPersona||!postWork||!postHeadline.trim()||!postBody.trim())return;
  setBusy('post');
  const {error}=await supabase.from('promotion_posts').insert({campaign_id:postCampaign,persona_id:postPersona,work_id:postWork,headline:postHeadline.trim(),body:postBody.trim(),published:publishNow});
  if(error)notify('Promotional post could not be saved: '+error.message);
  else{setPostHeadline('');setPostBody('');setPublishNow(false);notify('Promotional post saved.');await load();}
  setBusy('');
 }

 async function updateCampaignStatus(item:Campaign){
  if(!supabase)return;const status=item.status==='active'?'paused':'active';setBusy(item.id);
  const {error}=await supabase.from('promotion_campaigns').update({status}).eq('id',item.id);
  if(error)notify('Campaign status could not be changed: '+error.message);else await load();setBusy('');
 }
 async function updatePersona(item:Persona){
  if(!supabase)return;setBusy(item.id);
  const {error}=await supabase.from('promotional_personas').update({active:!item.active}).eq('id',item.id);
  if(error)notify('Persona status could not be changed: '+error.message);else await load();setBusy('');
 }
 async function updatePost(item:Post){
  if(!supabase)return;setBusy(item.id);
  const {error}=await supabase.from('promotion_posts').update({published:!item.published}).eq('id',item.id);
  if(error)notify('Post status could not be changed: '+error.message);else await load();setBusy('');
 }
 function removePost(item:Post){
  if(!supabase)return;const db=supabase;
  setConfirmation({title:'Delete this promotional post?',message:'“'+item.headline+'” and its associated analytics will be removed.',confirmLabel:'Delete post',onConfirm:async()=>{
   setBusy(item.id);
   try{const {error}=await db.from('promotion_posts').delete().eq('id',item.id);if(error)notify('Post could not be deleted: '+error.message);else await load();}
   finally{setBusy('');}
  }});
 }
 function removePersona(item:Persona){
  if(!supabase)return;const db=supabase;
  setConfirmation({title:'Delete this promotional persona?',message:'“'+item.display_name+'” will be removed. Personas attached to posts cannot be deleted until those posts are removed.',confirmLabel:'Delete persona',onConfirm:async()=>{
   setBusy(item.id);
   try{const {error}=await db.from('promotional_personas').delete().eq('id',item.id);if(error)notify('Persona could not be deleted: '+error.message);else await load();}
   finally{setBusy('');}
  }});
 }

 async function runConfirmation(){if(!confirmation||confirmationBusy)return;const pending=confirmation;setConfirmationBusy(true);try{await pending.onConfirm();}catch(error){notify(error instanceof Error?error.message:'That action could not be completed.');}finally{setConfirmationBusy(false);setConfirmation(null);}}
 const tabs:[PanelTab,string,typeof Megaphone][]=[['campaigns','Campaigns',Megaphone],['personas','Personas',Users],['posts','Promotional posts',BookOpen],['analytics','Analytics',BarChart3],['activity','Activity log',Activity]];
 if(loading)return <section className="forbidden-panel"><p>Opening the private control room…</p></section>;

 return <section className="forbidden-panel">
  <header className="forbidden-heading"><div><span className="eyebrow">OWNER ONLY · PRIVATE TOOLS</span><h2><ShieldAlert size={25}/> Forbidden <em>Panel.</em></h2><p>Manage campaigns, clearly labelled promotional characters and their performance.</p></div><span className="forbidden-lock">PRIVATE OWNER AREA</span></header>
  {loadError&&<div className="forbidden-load-error" role="alert"><div><b>Some owner records could not be loaded.</b><p>{loadError}</p><small>Existing records remain untouched. Retry when the connection is available.</small></div><button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Retry</button></div> <div className="forbidden-principle"><b>A note on honesty</b><span>Promotional personas are fictional characters, not real members. Their posts are labelled. This space does not create fake reviews, followers, likes or pretend engagement.</span></div>
  <nav className="forbidden-tabs">{tabs.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={14}/>{label}</button>)}</nav>

  {tab==='campaigns'&&<div className="forbidden-layout"><div className="forbidden-form-panel"><h3><Plus size={17}/> New campaign</h3><form onSubmit={createCampaign}><label>Campaign title<input value={campaignTitle} onChange={e=>setCampaignTitle(e.target.value)} maxLength={160} required placeholder="e.g. December literary spotlight"/></label><label>Objective<textarea value={campaignObjective} onChange={e=>setCampaignObjective(e.target.value)} rows={3} maxLength={1200} placeholder="What should this campaign help readers discover?"/></label><label>Featured work<div className="form-choice-row"><button type="button" className={!featuredWork?'form-choice active':'form-choice'} onClick={()=>setFeaturedWork('')}>No featured work</button>{works.map(work=><button type="button" key={work.work_id} className={featuredWork===work.work_id?'form-choice active':'form-choice'} onClick={()=>setFeaturedWork(work.work_id)}>{work.title} · {work.author}</button>)}</div></label><div className="forbidden-two-fields"><label>Starts<input type="date" value={startsAt} onChange={e=>setStartsAt(e.target.value)}/></label><label>Ends<input type="date" value={endsAt} onChange={e=>setEndsAt(e.target.value)}/></label></div><label>Initial status<div className="form-choice-row"><button type="button" className={campaignStatus==='draft'?'form-choice active':'form-choice'} onClick={()=>setCampaignStatus('draft')}>Draft</button><button type="button" className={campaignStatus==='active'?'form-choice active':'form-choice'} onClick={()=>setCampaignStatus('active')}>Active</button></div></label><button className="forbidden-primary" disabled={busy==='campaign'}>{busy==='campaign'?'Saving…':'Create campaign'}</button></form></div><div className="forbidden-list-panel"><div className="forbidden-list-heading"><h3>Campaigns</h3><span>{campaigns.length} TOTAL</span></div>{campaigns.length?campaigns.map(item=><article className="forbidden-record" key={item.id}><div><small className={'forbidden-status '+item.status}>{item.status}</small><h4>{item.title}</h4><p>{item.objective||'No objective added.'}</p><small>{item.featured_work_id?workMap.get(item.featured_work_id)||'Featured work':''}</small></div><button onClick={()=>updateCampaignStatus(item)} disabled={busy===item.id}>{item.status==='active'?'Pause':'Activate'}</button></article>):<p className="forbidden-empty">No campaigns yet. You can start one here.</p>}</div></div>}

  {tab==='personas'&&<div className="forbidden-layout"><div className="forbidden-form-panel"><h3><Plus size={17}/> Create a persona</h3><p className="forbidden-hint">Every identity created here is permanently typed and labelled as a fictional promotional persona. It cannot sign in or follow real members.</p><form onSubmit={createPersona}><label>Display name<input value={personaName} onChange={e=>setPersonaName(e.target.value)} maxLength={80} required placeholder="e.g. The Midnight Curator"/></label><label>Character description<textarea value={personaBio} onChange={e=>setPersonaBio(e.target.value)} rows={4} maxLength={600} placeholder="Describe the fictional editorial voice."/></label><label>Avatar image URL<input value={personaAvatar} onChange={e=>setPersonaAvatar(e.target.value)} placeholder="Optional image URL"/></label><div className="forbidden-disclosure">PUBLIC LABEL: PROMOTIONAL PERSONA</div><button className="forbidden-primary" disabled={busy==='persona'}>{busy==='persona'?'Creating…':'Create persona'}</button></form></div><div className="forbidden-list-panel"><div className="forbidden-list-heading"><h3>Promotional personas</h3><span>{personas.length} TOTAL</span></div>{personas.length?personas.map(item=><article className="forbidden-record" key={item.id}><div className="forbidden-persona-record">{item.avatar_url?<img src={item.avatar_url} alt=""/>:<span>{item.display_name.slice(0,1).toUpperCase()}</span>}<div><small className="forbidden-disclosure">{item.disclosure_label}</small><h4>{item.display_name}</h4><p>{item.bio||'No character description.'}</p><small>{item.persona_type}</small></div></div><button onClick={()=>updatePersona(item)} disabled={busy===item.id}>{item.active?'Deactivate':'Activate'}</button><button className="forbidden-delete" onClick={()=>removePersona(item)} disabled={busy===item.id}><Trash2 size={13}/></button></article>):<p className="forbidden-empty">No promotional characters yet.</p>}</div></div>}

  {tab==='posts'&&<div className="forbidden-layout"><div className="forbidden-form-panel"><h3><Plus size={17}/> Compose promotion</h3><p className="forbidden-hint">Write a promotional post, but don't make the character sound like a real customer, reader or reviewer.</p><form onSubmit={createPost}><label>Campaign<div className="form-choice-row">{campaigns.map(item=><button type="button" key={item.id} className={postCampaign===item.id?'form-choice active':'form-choice'} onClick={()=>setPostCampaign(item.id)}>{item.title} · {item.status}</button>)}</div></label><label>Promotional persona<div className="form-choice-row">{personas.filter(item=>item.active).map(item=><button type="button" key={item.id} className={postPersona===item.id?'form-choice active':'form-choice'} onClick={()=>setPostPersona(item.id)}>{item.display_name} · Promotional persona</button>)}</div></label><label>Published work<div className="form-choice-row">{works.map(item=><button type="button" key={item.work_id} className={postWork===item.work_id?'form-choice active':'form-choice'} onClick={()=>setPostWork(item.work_id)}>{item.title} · {item.author}</button>)}</div></label><label>Headline<input value={postHeadline} onChange={e=>setPostHeadline(e.target.value)} maxLength={160} required/></label><label>Promotional copy<textarea value={postBody} onChange={e=>setPostBody(e.target.value)} rows={5} maxLength={5000} required placeholder="Invite people to read the work. Don't write a made-up customer review."/></label><label className="forbidden-check"><input type="checkbox" checked={publishNow} onChange={e=>setPublishNow(e.target.checked)}/> Publish now (the campaign must also be active)</label><button className="forbidden-primary" disabled={busy==='post'}>{busy==='post'?'Saving…':'Save promotional post'}</button></form></div><div className="forbidden-list-panel"><div className="forbidden-list-heading"><h3>Promotional posts</h3><span>{posts.length} TOTAL</span></div>{posts.length?posts.map(item=><article className="forbidden-record" key={item.id}><div><small className={'forbidden-status '+(item.published?'active':'draft')}>{item.published?'published':'draft'}</small><h4>{item.headline}</h4><p>{personaMap.get(item.persona_id)||'Persona'} · {campaignMap.get(item.campaign_id)||'Campaign'}</p><small>{workMap.get(item.work_id)||'Work unavailable'}</small><p>{item.body}</p><div className="forbidden-post-stats"><span>{stats.get(item.id)?.views??0} views</span><span>{stats.get(item.id)?.clicks??0} clicks</span></div></div><button onClick={()=>updatePost(item)} disabled={busy===item.id}>{item.published?'Unpublish':'Publish'}</button><button className="forbidden-delete" onClick={()=>removePost(item)} disabled={busy===item.id}><Trash2 size={13}/></button></article>):<p className="forbidden-empty">No promotional posts yet.</p>}</div></div>}

  {tab==='analytics'&&<div className="forbidden-analytics"><div className="forbidden-metrics"><article><small>Tracked views</small><b>{totals.views.toLocaleString()}</b></article><article><small>Tracked clicks</small><b>{totals.clicks.toLocaleString()}</b></article><article><small>Active campaigns</small><b>{campaigns.filter(item=>item.status==='active').length}</b></article><article><small>Live personas</small><b>{personas.filter(item=>item.active).length}</b></article></div><div className="forbidden-list-heading"><h3>Performance by post</h3><span>SESSION-DE-DUPLICATED EVENTS</span></div>{posts.map(item=><article className="forbidden-analytics-row" key={item.id}><div><b>{item.headline}</b><small>{personaMap.get(item.persona_id)} · {campaignMap.get(item.campaign_id)}</small></div><span>{stats.get(item.id)?.views??0} views</span><span>{stats.get(item.id)?.clicks??0} clicks</span></article>)}{!posts.length&&<p className="forbidden-empty">Analytics will appear after the first promotional post.</p>}<p className="forbidden-hint">Counts are aggregate, session-deduplicated events. WORDSMITH does not store account IDs or IP addresses in this analytics stream.</p></div>}

  {tab==='activity'&&<div className="forbidden-list-panel forbidden-activity"><div className="forbidden-list-heading"><h3>Administrative activity</h3><span>LAST 100 EVENTS</span></div>{activity.length?activity.map(item=><article className="forbidden-activity-row" key={item.id}><span><CalendarDays size={14}/></span><div><b>{item.summary}</b><small>{item.entity_type} · {new Date(item.created_at).toLocaleString()}</small></div><small>{item.action}</small></article>):<p className="forbidden-empty">No activity recorded yet.</p>}</div>}
  {confirmation&&<WordsmithConfirmDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.confirmLabel} destructive busy={confirmationBusy} onCancel={()=>setConfirmation(null)} onConfirm={()=>void runConfirmation()}/>}
 </section>;
}
