import {useCallback,useEffect,useMemo,useState} from 'react';
import {Flame,CalendarDays,Clock3,RefreshCw} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {getPendingReadingActivity} from '../lib/offlineLibrary';
type EventRow={activity_date:string;seconds_read:number};
const dayKey=(date:Date)=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
const shiftDay=(date:Date,offset:number)=>{const next=new Date(date);next.setDate(next.getDate()+offset);return next;};
export default function ReadingStreak({userId}:{userId:string}){
 const [rows,setRows]=useState<EventRow[]>([]);
 const [pending,setPending]=useState(0);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  if(!supabase||!userId)return;
  setLoading(true);setError('');
  const since=dayKey(shiftDay(new Date(),-365));
  const [remote,local]=await Promise.all([
   supabase.from('reading_activity_events').select('activity_date,seconds_read').eq('user_id',userId).gte('activity_date',since).order('activity_date',{ascending:true}),
   getPendingReadingActivity(userId).catch(()=>[])
  ]);
  if(remote.error){setError('Your reading history could not be refreshed.');setLoading(false);return;}
  setRows([...(remote.data??[]),...local].map(row=>({activity_date:row.activity_date,seconds_read:Number(row.seconds_read)})));
  setPending(local.length);setLoading(false);
 },[userId]);
 useEffect(()=>{void load();const onOnline=()=>void load();const onActivity=()=>void load();window.addEventListener('online',onOnline);window.addEventListener('wordsmith-reading-activity-updated',onActivity);return()=>{window.removeEventListener('online',onOnline);window.removeEventListener('wordsmith-reading-activity-updated',onActivity);};},[load]);
 const stats=useMemo(()=>{
  const totals=new Map<string,number>();rows.forEach(row=>totals.set(row.activity_date,(totals.get(row.activity_date)||0)+row.seconds_read));
  const active=[...totals.entries()].filter(([,seconds])=>seconds>=300).map(([day])=>day).sort();
  const today=dayKey(new Date());const yesterday=dayKey(shiftDay(new Date(),-1));
  let current=0;let cursor=(totals.get(today)||0)>=300?new Date():(totals.get(yesterday)||0)>=300?shiftDay(new Date(),-1):null;
  while(cursor&&(totals.get(dayKey(cursor))||0)>=300){current++;cursor=shiftDay(cursor,-1);}
  let best=0,run=0,prior='';
  active.forEach(day=>{const expected=prior?dayKey(shiftDay(new Date(prior+'T12:00:00'),1)):'';run=prior&&day===expected?run+1:1;best=Math.max(best,run);prior=day;});
  const weekStart=dayKey(shiftDay(new Date(),-6));
  const weekSeconds=[...totals.entries()].filter(([day])=>day>=weekStart).reduce((sum,[,seconds])=>sum+seconds,0);
  const calendar=Array.from({length:35},(_,i)=>{const date=shiftDay(new Date(),i-34);const key=dayKey(date);return {key,label:date.toLocaleDateString(undefined,{weekday:'short',day:'numeric'}),active:(totals.get(key)||0)>=300,today:key===today};});
  return {current,best,weekMinutes:Math.floor(weekSeconds/60),calendar,activeDays:active.length};
 },[rows]);
 return <section className="reading-streak-panel" aria-label="Reading streak">
  <div className="reading-streak-head"><div><span className="eyebrow">A LITTLE READING, OFTEN</span><h3><Flame size={20}/> Reading streak</h3><p>Five minutes with a book counts. Keep coming back when you can.</p></div><button type="button" className="quiet" onClick={()=>void load()} disabled={loading} aria-label="Refresh reading streak"><RefreshCw size={15}/></button></div>
  <div className="reading-streak-stats"><div><strong>{stats.current}</strong><span>Current streak</span></div><div><strong>{stats.best}</strong><span>Longest streak</span></div><div><strong>{stats.weekMinutes}</strong><span>Minutes this week</span></div></div>
  <div className="reading-streak-calendar" aria-label="Last 35 days of reading activity">{stats.calendar.map(day=><span key={day.key} className={(day.active?'active ':'')+(day.today?'today':'')} title={day.label+(day.active?' · goal reached':' · below daily goal')}/>)}</div>
  <div className="reading-streak-foot"><span><CalendarDays size={14}/> {stats.activeDays} days you've read in the last year</span><span><Clock3 size={14}/> Daily goal: 5 min</span></div>
  {loading&&<small className="reading-streak-status">Updating your reading history…</small>}
  {pending>0&&<small className="reading-streak-status"> {pending} reading session{pending===1?'':'s'} waiting to sync when online.</small>}
  {error&&<small className="reading-streak-status">{error}</small>}
 </section>;
}
