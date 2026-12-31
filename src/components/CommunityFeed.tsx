import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Flag, Heart, MessageCircle, MoreHorizontal, Search, Send, Users, X, Check, EyeOff, PenLine, ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';

type PostRow = { id:string; author_id:string; post_type:string; body:string; work_id:string|null; status:string; created_at:string };
type Profile = { user_id:string; name:string; photo:string; show_name:boolean };
type ReactionRow = { post_id:string; user_id:string; reaction:string };
type CommentRow = { id:string; post_id:string; author_id:string; body:string; created_at:string; authorName?:string };
type ReportRow = { id:string; post_id:string; reporter_id:string; reason:string; details:string; created_at:string; postBody:string; reporterName:string };
type Post = PostRow & { authorName:string; authorPhoto:string; workTitle:string; workAuthor:string; reactions:Record<string,number>; myReaction:string; saved:boolean; following:boolean; commentCount:number };
type Tab = 'for-you'|'following'|'saved'|'mine'|'moderation'|'quotes'|'workshop';
const REPORT_REASONS = [
 {value:'spam',label:'Spam or promotion'},
 {value:'harassment',label:'Harassment'},
 {value:'hate',label:'Hateful content'},
 {value:'sexual_content',label:'Sexual content'},
 {value:'violence',label:'Violence or threats'},
 {value:'copyright',label:'Copyright or plagiarism'},
 {value:'impersonation',label:'Impersonation'},
 {value:'other',label:'Other'},
];

export default function CommunityFeed({userId,isOwner,notify,onOpenWork,initialTab='for-you',onTabChange}:{userId:string;isOwner:boolean;notify:(message:string)=>void;onOpenWork:(work:{work_id:string;title:string;author:string;category:string;summary:string;body:string;cover:string;published_at:string})=>void;initialTab?:Tab;onTabChange?:(tab:Tab)=>void}){
 void onOpenWork;
 const [tab,setTab]=useState<Tab>(initialTab);
 const [workshopView,setWorkshopView]=useState<'feed'|'request'>('feed');
 const changeTab=(next:Tab)=>{setTab(next);setWorkshopView('feed');onTabChange?.(next)};
 const [posts,setPosts]=useState<Post[]>([]);
 const [composerOpen,setComposerOpen]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [search,setSearch]=useState('');
 const [postType,setPostType]=useState('thought');
 const [body,setBody]=useState('');
 const [editingPost,setEditingPost]=useState<string|null>(null);
 const [ownershipConfirmed,setOwnershipConfirmed]=useState(false);
 const [workId,setWorkId]=useState('');
 const [works,setWorks]=useState<{work_id:string;title:string;author:string}[]>([]);
 const [commentsFor,setCommentsFor]=useState('');
 const [comments,setComments]=useState<CommentRow[]>([]);
 const [commentDraft,setCommentDraft]=useState('');
 const [reporting,setReporting]=useState('');
 const [reportReason,setReportReason]=useState('spam');
 const [reportDetails,setReportDetails]=useState('');
 const [reports,setReports]=useState<ReportRow[]>([]);

 const loadFeed=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  if(tab==='quotes'){setPosts([]);setLoading(false);return;}
  setLoading(true);
  try{
   let authorIds:string[]=[];
   let savedIds:string[]=[];
   if(tab==='following'){
    const {data,error}=await supabase.from('community_follows').select('followed_id').eq('follower_id',userId);
    if(error)throw error;
    authorIds=(data??[]).map(x=>x.followed_id);
    if(!authorIds.length){setPosts([]);setLoading(false);return;}
   }
   if(tab==='saved'){
    const {data,error}=await supabase.from('community_saves').select('post_id').eq('user_id',userId);
    if(error)throw error;
    savedIds=(data??[]).map(x=>x.post_id);
    if(!savedIds.length){setPosts([]);setLoading(false);return;}
   }
   let request=supabase.from('community_posts').select('id,author_id,post_type,body,work_id,status,created_at').order('created_at',{ascending:false}).limit(40);
   if(tab==='following')request=request.eq('status','published').in('author_id',authorIds);
   else if(tab==='saved')request=request.eq('status','published').in('id',savedIds);
   else if(tab==='workshop')request=request.eq('status','published').eq('post_type','question').ilike('body','WORDSMITH WORKSHOP REQUEST ·%');
   else if(tab==='mine')request=request.eq('author_id',userId);
   else if(tab==='moderation'&&isOwner)request=request.eq('status','pending');
   else request=request.eq('status','published');
   if(search.trim())request=request.ilike('body','%'+search.trim().replace(/[%_]/g,'\\$&')+'%');
   const {data,error}=await request;
   if(error)throw error;
   const rows=(data??[]) as PostRow[];
   if(!rows.length){setPosts([]);setLoading(false);return;}
   const ids=rows.map(x=>x.id);
   const authors=[...new Set(rows.map(x=>x.author_id))];
   const workIds=[...new Set(rows.map(x=>x.work_id).filter(Boolean))] as string[];
   const [profileRes,workRes,reactionRes,commentRes,saveRes,followRes]=await Promise.all([
    supabase.from('profiles').select('user_id,name,photo,show_name').in('user_id',authors),
    workIds.length?supabase.from('published_works').select('work_id,title,author').in('work_id',workIds):Promise.resolve({data:[],error:null}),
    supabase.from('community_reactions').select('post_id,user_id,reaction').in('post_id',ids),
    supabase.from('community_comments').select('post_id').in('post_id',ids).eq('hidden',false),
    supabase.from('community_saves').select('post_id').eq('user_id',userId).in('post_id',ids),
    supabase.from('community_follows').select('followed_id').eq('follower_id',userId).in('followed_id',authors),
   ]);
   for(const result of [profileRes,workRes,reactionRes,commentRes,saveRes,followRes])if(result.error)throw result.error;
   const profileMap=new Map<string,Profile>(((profileRes.data??[]) as Profile[]).map(p=>[p.user_id,p] as [string,Profile]));
   const workMap=new Map<string,{work_id:string;title:string;author:string}>(((workRes.data??[]) as {work_id:string;title:string;author:string}[]).map(w=>[w.work_id,w] as [string,{work_id:string;title:string;author:string}]));
   const reactionRows=(reactionRes.data??[]) as ReactionRow[];
   const commentCounts=new Map<string,number>();
   for(const c of commentRes.data??[])commentCounts.set(c.post_id,(commentCounts.get(c.post_id)||0)+1);
   const savedSet=new Set((saveRes.data??[]).map(x=>x.post_id));
   const followSet=new Set((followRes.data??[]).map(x=>x.followed_id));
   setPosts(rows.map(row=>{
    const profile=profileMap.get(row.author_id);
    const work=row.work_id?workMap.get(row.work_id):null;
    const own=reactionRows.find(r=>r.post_id===row.id&&r.user_id===userId);
    const counts:Record<string,number>={};
    for(const r of reactionRows.filter(x=>x.post_id===row.id))counts[r.reaction]=(counts[r.reaction]||0)+1;
    return {...row,authorName:profile?.show_name===false?'Reader':profile?.name||'WORDSMITH member',authorPhoto:profile?.photo||'',workTitle:work?.title||'',workAuthor:work?.author||'',reactions:counts,myReaction:own?.reaction||'',saved:savedSet.has(row.id),following:followSet.has(row.author_id),commentCount:commentCounts.get(row.id)||0};
   }));
  }catch(error){notify(error instanceof Error?error.message:'The feed could not load. Please try again.');}
  finally{setLoading(false);}
 },[tab,userId,isOwner,search,notify]);

 useEffect(()=>{const timer=window.setTimeout(()=>void loadFeed(),250);return()=>window.clearTimeout(timer);},[loadFeed]);
 // Keep every signed-in member's feed in sync across devices without polling or manual refresh.
 useEffect(()=>{
  const client=supabase;
  if(!client)return;
  const channel=client.channel('community-live-'+userId)
   .on('postgres_changes',{event:'*',schema:'public',table:'community_posts'},()=>{void loadFeed();})
   .on('postgres_changes',{event:'*',schema:'public',table:'community_reactions'},()=>{void loadFeed();})
   .on('postgres_changes',{event:'*',schema:'public',table:'community_comments'},(payload)=>{
    void loadFeed();
    const postId=String((payload.new as {post_id?:string}|undefined)?.post_id??(payload.old as {post_id?:string}|undefined)?.post_id??'');
    if(commentsFor&&postId===commentsFor)void loadComments(postId);
   })
   .subscribe();
  return()=>{void client.removeChannel(channel);};
 },[userId,loadFeed,commentsFor]);
 useEffect(()=>{
  if(tab!=='moderation'||!isOwner||!supabase){setReports([]);return;}
  let live=true;
  (async()=>{
   const {data,error}=await supabase.from('community_reports').select('id,post_id,reporter_id,reason,details,created_at').eq('status','open').order('created_at',{ascending:false}).limit(60);
   if(error){notify('Community reports could not load: '+error.message);return;}
   const rows=(data??[]) as Omit<ReportRow,'postBody'|'reporterName'>[];
   if(!rows.length){if(live)setReports([]);return;}
   const [postsRes,profilesRes]=await Promise.all([
    supabase.from('community_posts').select('id,body').in('id',[...new Set(rows.map(x=>x.post_id))]),
    supabase.from('profiles').select('user_id,name').in('user_id',[...new Set(rows.map(x=>x.reporter_id))])
   ]);
   if(!live)return;
   if(postsRes.error||profilesRes.error){notify('Report details could not be loaded.');return;}
   const postMap=new Map((postsRes.data??[]).map((x:any)=>[x.id,x.body]));
   const profileMap=new Map((profilesRes.data??[]).map((x:any)=>[x.user_id,x.name]));
   setReports(rows.map(row=>({...row,postBody:postMap.get(row.post_id)||'Post no longer available.',reporterName:profileMap.get(row.reporter_id)||'WORDSMITH member'})));
  })();
  return()=>{live=false;};
 },[tab,isOwner,notify]);
 useEffect(()=>{if(!supabase)return;supabase.from('published_works').select('work_id,title,author').order('published_at',{ascending:false}).limit(60).then(({data,error})=>{if(error)notify('Work tags could not load: '+error.message);else setWorks((data??[]) as {work_id:string;title:string;author:string}[]);});},[notify]);

 const wordCount=useMemo(()=>body.trim()?body.trim().split(/\s+/).length:0,[body]);
 function requestCritique(){
  setEditingPost(null);setPostType('question');setWorkId('');setOwnershipConfirmed(false);
  setBody('WORDSMITH WORKSHOP REQUEST ·\n\nWork title:\nLiterary form / genre:\nExcerpt or context (share only what you are comfortable making public):\nWhat feedback would help you most?\n');
  setComposerOpen(false);setWorkshopView('request');window.scrollTo({top:0,behavior:'smooth'});
 }
 async function publishPost(){
  if(!supabase)return;
  if(body.trim().length<2||body.trim().length>5000)return notify('Posts need to be between 2 and 5,000 characters.');
  if(postType==='poem'&&!ownershipConfirmed)return notify('Please confirm that you wrote this poem or have permission to share it.');
  const isWorkshopRequest=body.trim().startsWith('WORDSMITH WORKSHOP REQUEST ·');
  setBusy(true);
  const result=editingPost
   ?await supabase.from('community_posts').update({post_type:postType,body:body.trim(),work_id:workId||null,ownership_confirmed:ownershipConfirmed,updated_at:new Date().toISOString()}).eq('id',editingPost).eq('author_id',userId).select('id,status').single()
   :await supabase.from('community_posts').insert({author_id:userId,post_type:postType,body:body.trim(),work_id:workId||null,ownership_confirmed:ownershipConfirmed,status:'published'}).select('id,status').single();
  if(result.error||!result.data)notify(editingPost?'We could not update your post: '+(result.error?.message||'The post is no longer editable.'):'We could not publish your post: '+(result.error?.message||'No post record was returned.'));
  else{setBody('');setWorkId('');setOwnershipConfirmed(false);setEditingPost(null);setComposerOpen(false);changeTab(result.data.status==='pending'?'mine':isWorkshopRequest?'workshop':'for-you');notify(editingPost?'Your changes have been saved.':result.data.status==='pending'?'Your post is saved privately while the team reviews it.':isWorkshopRequest?'Your critique request is now in the Literary Workshop.':'Your post is up. The community can see it now.');}
  setBusy(false);
 }
 async function react(post:Post,reaction:string){
  if(!supabase)return;
  const {error}=post.myReaction===reaction
   ?await supabase.from('community_reactions').delete().eq('post_id',post.id).eq('user_id',userId)
   :await supabase.from('community_reactions').upsert({post_id:post.id,user_id:userId,reaction},{onConflict:'post_id,user_id'});
  if(error)notify('Reaction could not be saved: '+error.message);else void loadFeed();
 }
 async function toggleSave(post:Post){
  if(!supabase)return;
  const {error}=post.saved
   ?await supabase.from('community_saves').delete().eq('user_id',userId).eq('post_id',post.id)
   :await supabase.from('community_saves').insert({user_id:userId,post_id:post.id});
  if(error)notify('Post could not be saved: '+error.message);else{notify(post.saved?'Removed from favourites.':'Added to favourites.');void loadFeed();}
 }
 async function loadComments(postId:string){
  if(!supabase)return;
  const {data,error}=await supabase.from('community_comments').select('id,post_id,author_id,body,created_at').eq('post_id',postId).eq('hidden',false).order('created_at',{ascending:true}).limit(100);
  if(error){notify('Comments could not load: '+error.message);return;}
  const rows=(data??[]) as CommentRow[];
  const ids=[...new Set(rows.map(x=>x.author_id))];
  const profiles=ids.length?await supabase.from('profiles').select('user_id,name,show_name').in('user_id',ids):{data:[],error:null};
  const map=new Map<string,string>(((profiles.data??[]) as {user_id:string;name:string;show_name:boolean}[]).map(x=>[x.user_id,x.show_name===false?'Reader':x.name] as [string,string]));
  setComments(rows.map(x=>({...x,authorName:map.get(x.author_id)||'WORDSMITH member'})));
 }
 async function openComments(post:Post){
  if(commentsFor===post.id){setCommentsFor('');setComments([]);return;}
  setCommentsFor(post.id);
  await loadComments(post.id);
 }
 async function sendComment(post:Post){
  if(!supabase||!commentDraft.trim())return;
  const {error}=await supabase.from('community_comments').insert({post_id:post.id,author_id:userId,body:commentDraft.trim()});
  if(error)notify('Comment could not be posted: '+error.message);
  else{setCommentDraft('');await loadComments(post.id);void loadFeed();}
 }
 async function reportPost(post:Post){
  if(!supabase)return;
  const {error}=await supabase.from('community_reports').insert({post_id:post.id,reporter_id:userId,reason:reportReason,details:reportDetails.trim()});
  if(error)notify(error.code==='23505'?'You have already reported this post.':'Report could not be submitted: '+error.message);
  else{notify('Your report has been sent to the editorial team.');setReporting('');setReportDetails('');}
 }
 async function resolveReport(report:ReportRow,decision:'reviewed'|'dismissed'|'hide'){
  if(!supabase||!isOwner)return;
  if(decision==='hide'){
   const {error:hideError}=await supabase.from('community_posts').update({status:'hidden'}).eq('id',report.post_id);
   if(hideError){notify('The reported post could not be hidden: '+hideError.message);return;}
  }
  const {error}=await supabase.from('community_reports').update({status:decision==='hide'?'reviewed':decision}).eq('id',report.id);
  if(error)notify('Report status could not be updated: '+error.message);
  else{setReports(old=>old.filter(x=>x.id!==report.id));notify(decision==='hide'?'Post hidden and report reviewed.':decision==='dismissed'?'Report dismissed.':'Report marked as reviewed.');void loadFeed();}
 }
 async function moderatePost(post:Post,status:'published'|'rejected'|'hidden'){
  if(!supabase||!isOwner)return;
  const {error}=await supabase.from('community_posts').update({status,updated_at:new Date().toISOString()}).eq('id',post.id);
  if(error)notify('Moderation action failed: '+error.message);else{notify(status==='published'?'Post approved and published.':status==='hidden'?'Post hidden from the public feed.':'Post declined.');void loadFeed();}
 }

 if(workshopView==='request')return <section className="community-room community-critique-page">
  <header className="community-critique-top"><button type="button" className="quiet" onClick={()=>{setWorkshopView('feed');setBody('');setWorkId('');setOwnershipConfirmed(false);}}><ArrowLeft size={15}/> Back to Community</button><span className="eyebrow">WORDSMITH LITERARY WORKSHOP</span></header>
  <div className="community-critique-heading"><span className="eyebrow">A PLACE TO GET USEFUL FEEDBACK</span><h2>Request a critique</h2><p>Tell readers what you're working on and what kind of feedback would help. Your request will appear in the Workshop, where members can respond.</p></div>
  <div className="community-critique-guidance"><b>Before you submit</b><span>Everyone signed in to the Community can see these requests. Only share an excerpt you're comfortable making public. Don't post another writer's unpublished work without their permission.</span></div>
  <div className="community-composer community-critique-composer">
   <div className="community-compose-title"><span className="eyebrow">YOUR CRITIQUE BRIEF</span><span>{wordCount.toLocaleString()} words · {body.length.toLocaleString()} characters</span></div>
   <div className="community-choice-block community-work-shelf-block"><span className="community-choice-label">Link a published work (optional)</span><div className="community-work-shelf" role="group" aria-label="Choose a published work"><button type="button" className={workId===''?'community-work-card active':'community-work-card'} aria-pressed={workId===''} onClick={()=>setWorkId('')}><span className="community-work-card-kicker">NO LINK</span><b>No published work</b><small>Leave this request untagged</small></button>{works.map(w=><button type="button" key={w.work_id} className={workId===w.work_id?'community-work-card active':'community-work-card'} aria-pressed={workId===w.work_id} onClick={()=>setWorkId(w.work_id)}><span className="community-work-card-kicker">PUBLISHED WORK</span><b>{w.title}</b><small>by {w.author}</small></button>)}</div></div>
   <label className="community-critique-label" htmlFor="community-critique-body">Your question or excerpt</label>
   <textarea id="community-critique-body" rows={15} maxLength={5000} value={body} onChange={e=>setBody(e.target.value)} placeholder="Tell us what the work is, share an excerpt if useful, and explain what you'd like readers to look at…"/>
   <div className="community-compose-bottom"><small>What would help most: thoughts on the plot, characters, pacing, language, imagery or the overall reading experience?</small><button type="button" className="quiet" onClick={()=>{setWorkshopView('feed');setBody('');setWorkId('');}}>Cancel</button><button className="primary" onClick={publishPost} disabled={busy||body.trim().length<2}><Send size={15}/>{busy?'Submitting…':'Post my request'}</button></div>
  </div>
 </section>;
 return <section className={tab==='quotes'?'community-room community-room-quotes':'community-room'}>
  <section className="community-workshop-banner community-workshop-compact"><div><span className="eyebrow">WORKSHOP</span><h3>Could use another pair of eyes?</h3></div><button className="primary" type="button" onClick={requestCritique}><PenLine size={15}/> Request critique</button></section>
  <div className="community-feed-heading community-feed-heading-compact"><div><h3>Feed</h3></div><button className="primary community-new-post" onClick={()=>setComposerOpen(value=>!value)}><Send size={14}/>{composerOpen?'Close':'Post'}</button></div>
  {composerOpen&&<div className="community-composer community-composer-quiet"><div className="community-compose-title"><span className="eyebrow">{editingPost?'EDIT POST':'NEW POST'}</span></div><div className="community-choice-block community-work-shelf-block"><span className="community-choice-label">Tag a work</span><div className="community-work-shelf" role="group" aria-label="Tag this post with a published work"><button type="button" className={workId===''?'community-work-card active':'community-work-card'} aria-pressed={workId===''} onClick={()=>setWorkId('')}><span className="community-work-card-kicker">NO LINK</span><b>No work tagged</b><small>Post without a title</small></button>{works.map(w=><button type="button" key={w.work_id} className={workId===w.work_id?'community-work-card active':'community-work-card'} aria-pressed={workId===w.work_id} onClick={()=>setWorkId(w.work_id)}><span className="community-work-card-kicker">PUBLISHED WORK</span><b>{w.title}</b><small>by {w.author}</small></button>)}</div></div><textarea rows={4} maxLength={5000} value={body} onChange={e=>setBody(e.target.value)} placeholder="Enlighten us…"/>{postType==='poem'&&<label className="community-consent"><input type="checkbox" checked={ownershipConfirmed} onChange={e=>setOwnershipConfirmed(e.target.checked)}/> I confirm this is my original writing or I have permission to share it.</label>}<div className="community-compose-bottom">{editingPost&&<button className="quiet" onClick={()=>{setEditingPost(null);setBody('');setWorkId('');setOwnershipConfirmed(false);setComposerOpen(false);}}>Cancel</button>}<button className="primary" onClick={publishPost} disabled={busy||body.trim().length<2}><Send size={14}/>{busy?'Publishing…':editingPost?'Save':'Publish'}</button></div></div>}
  <div className="community-toolbar"><div className="community-feed-filters" role="group" aria-label="Feed filters"><button className={tab==='for-you'?'active':''} onClick={()=>changeTab('for-you')}>For you</button><button className={tab==='following'?'active':''} onClick={()=>changeTab('following')}>Following</button><button className={tab==='workshop'?'active':''} onClick={()=>changeTab('workshop')}>Workshop</button><label className="community-feed-more"><span className="sr-only">More feed views</span><select aria-label="More feed views" value={tab==='saved'||tab==='mine'||tab==='moderation'?tab:'more'} onChange={e=>{if(e.target.value!=='more')changeTab(e.target.value as Tab);}}><option value="more" disabled>More</option><option value="saved">Saved posts</option><option value="mine">My posts</option>{isOwner&&<option value="moderation">Review queue</option>}</select></label></div><label className="community-search"><Search size={14}/><input aria-label="Search conversations" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search the feed"/></label></div>
  {<>
  {tab==='moderation'&&isOwner&&<section className="community-report-queue"><div className="community-report-queue-head"><div><span className="eyebrow">SAFETY & TRUST</span><h3>Reported conversations</h3></div><span>{reports.length} open reports</span></div>{reports.length?reports.map(report=><article key={report.id}><div><b>{report.reporterName}</b><small>{REPORT_REASONS.find(x=>x.value===report.reason)?.label||report.reason} · {new Date(report.created_at).toLocaleDateString()}</small></div><blockquote>{report.postBody}</blockquote>{report.details&&<p>{report.details}</p>}<div className="community-moderation"><button onClick={()=>resolveReport(report,'reviewed')}>Mark reviewed</button><button onClick={()=>resolveReport(report,'dismissed')}>Dismiss</button><button onClick={()=>resolveReport(report,'hide')}><EyeOff size={14}/> Hide post</button></div></article>):<p className="muted">No open reports. Keep an eye on this queue as the community grows.</p>}</section>}
  {loading?<div className="community-loading"><span/><span/><span/></div>:posts.length?<div className="community-feed">{posts.map(post=><article className="community-post" key={post.id}><div className="community-post-top"><div className="community-author">{post.authorPhoto?<img src={post.authorPhoto} alt=""/>:<span>{post.authorName.slice(0,1).toUpperCase()}</span>}<div><b>{post.authorName}</b><small>{new Date(post.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></div></div><div className="community-post-top-tools">{tab==='moderation'?<span className="community-status">Awaiting review</span>:tab==='mine'&&post.status!=='published'?<span className="community-status">{post.status==='pending'?'Awaiting review':post.status}</span>:null}<details className="community-post-menu"><summary aria-label="Post options"><MoreHorizontal size={19}/></summary><div className="community-post-menu-items">{post.author_id===userId&&<button onClick={()=>{setEditingPost(post.id);setBody(post.body);setPostType(post.post_type);setWorkId(post.work_id||'');setOwnershipConfirmed(true);setComposerOpen(true);window.scrollTo({top:0,behavior:'smooth'});}}><PenLine size={13}/> Edit</button>}{post.author_id!==userId&&tab!=='moderation'&&<button onClick={()=>setReporting(post.id)}><Flag size={13}/> Report</button>}{tab==='moderation'&&isOwner&&<><button onClick={()=>moderatePost(post,'published')}><Check size={13}/> Approve</button><button onClick={()=>moderatePost(post,'rejected')}><X size={13}/> Decline</button><button onClick={()=>moderatePost(post,'hidden')}><EyeOff size={13}/> Hide</button></>}</div></details></div></div><p className="community-post-body">{post.body}</p>{post.workTitle&&<div className="community-work-tag"><span>CONNECTED WORK</span><b>{post.workTitle}</b><small>by {post.workAuthor}</small></div>}<div className="community-actions"><button className={'community-like'+(post.myReaction==='love'?' active':'')} onClick={()=>react(post,'love')} aria-label={post.myReaction==='love'?'Unlike':'Like'} aria-pressed={post.myReaction==='love'}><Heart size={17} fill={post.myReaction==='love'?'currentColor':'none'}/><span>Like</span><small>{post.reactions.love||0}</small></button><button onClick={()=>openComments(post)} aria-label="Comment"><MessageCircle size={17}/><span>Comment</span><small>{post.commentCount||0}</small></button><button onClick={()=>toggleSave(post)} className={post.saved?'active':''} aria-label={post.saved?'Remove from favourites':'Add to favourites'} aria-pressed={post.saved}><Bookmark size={17} fill={post.saved?'currentColor':'none'}/><span>{post.saved?'Favourited':'Add to favourites'}</span></button></div>{commentsFor===post.id&&<div className="community-comments"><div className="community-comment-compose"><textarea rows={2} maxLength={1500} value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a thoughtful response…"/><button className="quiet" onClick={()=>sendComment(post)} disabled={!commentDraft.trim()}>Reply</button></div>{comments.map(c=><article key={c.id}><b>{c.authorName}</b><small>{new Date(c.created_at).toLocaleDateString()}</small><p>{c.body}</p></article>)}</div>}{reporting===post.id&&<div className="community-report"><div className="community-report-head"><b>Report this post</b><button onClick={()=>setReporting('')}><X size={15}/></button></div><div className="community-choice-row report-reason-choices">{REPORT_REASONS.map(r=><button type="button" key={r.value} className={reportReason===r.value?'community-choice active':'community-choice'} onClick={()=>setReportReason(r.value)}>{r.label}</button>)}</div><textarea rows={2} maxLength={1000} value={reportDetails} onChange={e=>setReportDetails(e.target.value)} placeholder="Additional details (optional)"/><button className="quiet" onClick={()=>reportPost(post)}>Send private report</button></div>}</article>)}</div>:<div className="community-empty"><Users size={26}/><h3>{tab==='following'?'Your circle is waiting.':tab==='saved'?'No saved conversations yet.':tab==='moderation'?'The review queue is clear.':tab==='mine'?'Your first post is waiting.':tab==='workshop'?'The workshop is waiting for its first request.':'A thoughtful conversation starts somewhere.'}</h3><p>{tab==='following'?'Follow writers whose work or ideas you enjoy.':tab==='saved'?'Save a useful post and it will live here.':tab==='moderation'?'No posts are awaiting moderation. Member reports are shown in the safety queue above.':tab==='workshop'?'Request thoughtful feedback on a work in progress. Other members can respond in the comments.':'Share a thought, ask a question or start a discussion.'}</p></div>}

  </>}
 </section>;
}
