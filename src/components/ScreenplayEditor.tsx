import { useMemo, useRef, useState } from 'react';
import { Eye, PencilLine, Clapperboard, Type, AlignLeft, MessageSquareText, CornerDownLeft, Heading } from 'lucide-react';

type ElementKind = 'scene' | 'action' | 'character' | 'dialogue' | 'parenthetical' | 'transition';
type ScreenplayEditorProps = { value:string; onChange:(value:string)=>void; autoFocus?:boolean };

const elementButtons:{kind:ElementKind;label:string;sample:string;icon:typeof Heading}[] = [
 {kind:'scene',label:'Scene heading',sample:'INT. LOCATION - DAY',icon:Clapperboard},
 {kind:'action',label:'Action',sample:'Describe what the audience can see and hear.',icon:AlignLeft},
 {kind:'character',label:'Character',sample:'CHARACTER NAME',icon:Type},
 {kind:'dialogue',label:'Dialogue',sample:'    Dialogue goes here.',icon:MessageSquareText},
 {kind:'parenthetical',label:'Parenthetical',sample:'(quietly)',icon:CornerDownLeft},
 {kind:'transition',label:'Transition',sample:'CUT TO:',icon:Heading}
];

function classify(line:string):ElementKind {
 if(/^\s{4,}\S/.test(line))return 'dialogue';
 const value=line.trim();
 if(!value)return 'action';
 if(/^(INT\.|EXT\.|INT\s*\/\s*EXT\.|I\/E\.)/i.test(value))return 'scene';
 if(/^(CUT TO:|FADE IN:|FADE OUT\.?|DISSOLVE TO:|SMASH CUT TO:|MATCH CUT TO:|WIPE TO:)/i.test(value))return 'transition';
 if(/^\(.+\)$/.test(value))return 'parenthetical';
 if(value===value.toLocaleUpperCase()&&/[A-Z]/.test(value)&&value.length<=36&&!/[.!?]$/.test(value)&&!/^\d+$/.test(value))return 'character';
 return 'action';
}

export default function ScreenplayEditor({value,onChange,autoFocus=false}:ScreenplayEditorProps){
 const inputRef=useRef<HTMLTextAreaElement>(null);
 const [pageView,setPageView]=useState(false);
 const lines=value.replace(/\r/g,'').split('\n');
 const stats=useMemo(()=>({words:value.trim()?value.trim().split(/\s+/).length:0,scenes:lines.filter(line=>classify(line)==='scene').length,pages:Math.max(1,Math.ceil(lines.length/55)),characters:value.length}),[value]);
 function insert(kind:ElementKind){
  const input=inputRef.current;
  const sample=elementButtons.find(item=>item.kind===kind)?.sample||'';
  const start=input?.selectionStart??value.length;
  const end=input?.selectionEnd??value.length;
  const before=value.slice(0,start),after=value.slice(end);
  const prefix=before.length&&!before.endsWith('\n')?'\n':'';
  const suffix=after.length&&!after.startsWith('\n')?'\n':'';
  const insertion=prefix+sample+suffix;
  onChange(before+insertion+after);
  requestAnimationFrame(()=>{inputRef.current?.focus();const cursor=before.length+insertion.length;inputRef.current?.setSelectionRange(cursor,cursor);});
 }
 function handleKeyDown(event:React.KeyboardEvent<HTMLTextAreaElement>){
  const input=event.currentTarget;
  if(event.key==='Tab'){
   event.preventDefault();
   const start=input.selectionStart,end=input.selectionEnd;
   const next=value.slice(0,start)+'    '+value.slice(end);
   onChange(next);
   requestAnimationFrame(()=>{inputRef.current?.focus();inputRef.current?.setSelectionRange(start+4,start+4);});
   return;
  }
  if(event.key==='Enter'&&!event.shiftKey){
   const before=value.slice(0,input.selectionStart);
   const current=before.split('\n').pop()||'';
   const kind=classify(current);
   if(['scene','character','parenthetical','transition'].includes(kind)){
    event.preventDefault();
    const start=input.selectionStart,end=input.selectionEnd;
    const newline=kind==='character'||kind==='parenthetical'?'\n    ':'\n\n';
    const next=value.slice(0,start)+newline+value.slice(end);
    onChange(next);
    requestAnimationFrame(()=>{const cursor=start+newline.length;inputRef.current?.focus();inputRef.current?.setSelectionRange(cursor,cursor);});
   }
  }
 }
 return <div className="screenplay-editor">
  <div className="screenplay-editor-top">
   <div><span className="screenplay-live-dot"/> SCREENPLAY EDITOR <small>Courier 12 · page-aware drafting</small></div>
   <button type="button" className={pageView?'active':''} onClick={()=>setPageView(old=>!old)}>{pageView?<><PencilLine size={14}/> Edit script</>:<><Eye size={14}/> Page preview</>}</button>
  </div>
  <div className="screenplay-toolbar" aria-label="Insert screenplay element">
   {elementButtons.map(item=>{const Icon=item.icon;return <button type="button" key={item.kind} onClick={()=>insert(item.kind)} title={'Insert '+item.label}><Icon size={14}/><span>{item.label}</span></button>;})}
  </div>
  {pageView?<div className="screenplay-pages-preview" aria-label="Screenplay page preview">
   {Array.from({length:Math.max(1,Math.ceil(lines.length/55))},(_,pageIndex)=><div className="screenplay-page-preview" key={pageIndex}>
    {lines.slice(pageIndex*55,(pageIndex+1)*55).map((line,index)=>{const kind=classify(line);return <div key={index} className={'screenplay-line screenplay-line-'+kind}>{line||'\u00a0'}</div>;})}
    {pageIndex===0&&!value.trim()&&<p className="screenplay-empty">Your screenplay page preview will appear here.</p>}
    <div className="screenplay-page-number">{pageIndex+1}.</div>
   </div>)}
  </div>:<textarea ref={inputRef} autoFocus={autoFocus} className="screenplay-writing-area" value={value} onChange={event=>onChange(event.target.value)} onKeyDown={handleKeyDown} spellCheck placeholder={'INT. LOCATION - DAY\n\nDescribe visible action in present tense.\n\n                    CHARACTER NAME\n          Dialogue appears in its own block.\n\n                                                        CUT TO:'}/>}
  <div className="screenplay-editor-footer"><span>{stats.words.toLocaleString()} words</span><span>{stats.scenes} scenes</span><span>Approx. {stats.pages} screenplay page{stats.pages===1?'':'s'}</span><span>{stats.characters.toLocaleString()} characters</span></div>
  <p className="screenplay-editor-hint">Tip: press Tab to indent. Enter after a scene heading creates an action line; Enter after a character cue starts an indented dialogue line. Page count is an estimate.</p>
 </div>;
}
