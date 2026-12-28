import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Eye, PencilLine, Clapperboard, Type, AlignLeft, MessageSquareText, CornerDownLeft, Heading, Plus, ChevronDown, ChevronUp } from 'lucide-react';

type ElementKind = 'scene' | 'action' | 'character' | 'dialogue' | 'parenthetical' | 'transition';
type Block = { id:number; kind:ElementKind; text:string };
type ScreenplayEditorProps = { value:string; onChange:(value:string)=>void; autoFocus?:boolean };

const elementButtons:{kind:ElementKind;label:string;sample:string;icon:any}[] = [
 {kind:'scene',label:'Scene heading',sample:'INT. LOCATION - DAY',icon:Clapperboard},
 {kind:'action',label:'Action',sample:'Describe what the audience can see and hear.',icon:AlignLeft},
 {kind:'character',label:'Character',sample:'CHARACTER NAME',icon:Type},
 {kind:'dialogue',label:'Dialogue',sample:'Dialogue goes here.',icon:MessageSquareText},
 {kind:'parenthetical',label:'Parenthetical',sample:'(quietly)',icon:CornerDownLeft},
 {kind:'transition',label:'Transition',sample:'CUT TO:',icon:Heading}
];

function classify(line:string):ElementKind {
 if(/^\\s{4,}\\S/.test(line))return 'dialogue';
 const value=line.trim();
 if(!value)return 'action';
 if(/^(INT\\.|EXT\\.|INT\\s*\\/\\s*EXT\\.|I\\/E\\.)/i.test(value))return 'scene';
 if(/^(CUT TO:|FADE IN:|FADE OUT\\.?|DISSOLVE TO:|SMASH CUT TO:|MATCH CUT TO:|WIPE TO:)/i.test(value))return 'transition';
 if(/^\\(.+\\)$/.test(value))return 'parenthetical';
 if(value===value.toLocaleUpperCase()&&/[A-Z]/.test(value)&&value.length<=36&&!/[.!?]$/.test(value)&&!/^\\d+$/.test(value))return 'character';
 return 'action';
}
function parseBlocks(value:string):Block[]{
 const lines=value.replace(/\\r/g,'').split('\\n');
 return lines.map((line,index)=>{
  const kind=classify(line);
  let text=line;
  if(kind==='dialogue')text=line.replace(/^\\s{4}/,'');
  if(kind==='parenthetical')text=line.trim().replace(/^\\(|\\)$/g,'');
  return {id:index+1,kind,text};
 });
}
function serializeBlocks(blocks:Block[]):string{
 return blocks.map(block=>{
  const text=block.text;
  if(block.kind==='scene'||block.kind==='character'||block.kind==='transition')return text.toLocaleUpperCase();
  if(block.kind==='dialogue')return text.split('\\n').map(line=>'    '+line).join('\\n');
  if(block.kind==='parenthetical')return text?('('+text.replace(/^\\(|\\)$/g,'')+')'):'';
  return text;
 }).join('\\n');
}
function nextKind(kind:ElementKind):ElementKind{
 if(kind==='scene')return 'action';
 if(kind==='character'||kind==='parenthetical')return 'dialogue';
 if(kind==='dialogue')return 'character';
 if(kind==='transition')return 'scene';
 return 'action';
}
function countWords(value:string){const clean=value.trim();return clean?clean.split(/\\s+/).length:0;}

export default function ScreenplayEditor({value,onChange,autoFocus=false}:ScreenplayEditorProps){
 const [blocks,setBlocks]=useState<Block[]>(()=>parseBlocks(value));
 const [pageView,setPageView]=useState(false);
 const [activeId,setActiveId]=useState(1);
 const nextId=useRef(Math.max(1,parseBlocks(value).length)+1);
 const lastEmitted=useRef(value);
 const inputRefs=useRef<Record<number,HTMLTextAreaElement|null>>({});
 useEffect(()=>{
  if(value!==lastEmitted.current){const parsed=parseBlocks(value);setBlocks(parsed);nextId.current=Math.max(1,...parsed.map(b=>b.id))+1;lastEmitted.current=value;}
 },[value]);
 const plain=serializeBlocks(blocks);
 const stats=useMemo(()=>{
  const lines=blocks.reduce((sum,b)=>sum+Math.max(1,b.text.split('\\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/68)),0)),0);
  return {words:countWords(plain),scenes:blocks.filter(b=>b.kind==='scene').length,pages:Math.max(1,Math.ceil(lines/55)),characters:plain.length};
 },[blocks,plain]);
 function commit(next:Block[]){
  setBlocks(next);
  const output=serializeBlocks(next);
  lastEmitted.current=output;
  onChange(output);
 }
 function focusBlock(id:number,position?:number){
  setActiveId(id);
  requestAnimationFrame(()=>{const el=inputRefs.current[id];el?.focus();if(position!==undefined)el?.setSelectionRange(position,position);});
 }
 function insert(kind:ElementKind){
  const sample=elementButtons.find(item=>item.kind===kind)?.sample||'';
  const index=Math.max(0,blocks.findIndex(block=>block.id===activeId));
  const id=nextId.current++;
  const next=[...blocks.slice(0,index+1),{id,kind,text:sample},...blocks.slice(index+1)];
  commit(next);focusBlock(id,sample.length);
 }
 function changeText(id:number,text:string){
  commit(blocks.map(block=>block.id===id?{...block,text}:block));
 }
 function changeKind(id:number,kind:ElementKind){
  commit(blocks.map(block=>block.id===id?{...block,kind}:block));
  focusBlock(id);
 }
 function handleKeyDown(event:KeyboardEvent<HTMLTextAreaElement>,block:Block,index:number){
  const input=event.currentTarget;
  if(event.key==='Enter'&&!event.shiftKey){
   event.preventDefault();
   const start=input.selectionStart,end=input.selectionEnd;
   const left=block.text.slice(0,start),right=block.text.slice(end);
   const id=nextId.current++;
   const kind=right.trim()?block.kind:nextKind(block.kind);
   const next=blocks.flatMap(item=>item.id===block.id?[{...item,text:left},{id,kind,text:right}]:[item]);
   commit(next);focusBlock(id,0);return;
  }
  if(event.key==='Tab'){
   event.preventDefault();
   const kinds:ElementKind[]=['scene','action','character','dialogue','parenthetical','transition'];
   const current=kinds.indexOf(block.kind);
   const offset=event.shiftKey?-1:1;
   changeKind(block.id,kinds[(current+offset+kinds.length)%kinds.length]);
   return;
  }
  if(event.key==='Backspace'&&input.selectionStart===0&&input.selectionEnd===0&&index>0&&!block.text){
   event.preventDefault();
   const previous=blocks[index-1];commit(blocks.filter(item=>item.id!==block.id));focusBlock(previous.id,previous.text.length);
  }
  if(event.key==='ArrowUp'&&input.selectionStart===0&&input.selectionEnd===0&&index>0){
   const previous=blocks[index-1];focusBlock(previous.id,previous.text.length);
  }
  if(event.key==='ArrowDown'&&input.selectionStart===block.text.length&&input.selectionEnd===block.text.length&&index<blocks.length-1){
   focusBlock(blocks[index+1].id,0);
  }
 }
 return <div className="screenplay-editor">
  <div className="screenplay-editor-top">
   <div><span className="screenplay-live-dot"/> SCREENPLAY EDITOR <small>Structured elements · Courier 12 · page-aware drafting</small></div>
   <button type="button" className={pageView?'active':''} onClick={()=>setPageView(old=>!old)}>{pageView?<><PencilLine size={14}/> Edit script</>:<><Eye size={14}/> Page preview</>}</button>
  </div>
  <div className="screenplay-toolbar" aria-label="Insert screenplay element">
   {elementButtons.map(item=>{const Icon=item.icon;return <button type="button" key={item.kind} onClick={()=>insert(item.kind)} title={'Insert '+item.label}><Icon size={14}/><span>{item.label}</span></button>;})}
  </div>
  {pageView?<div className="screenplay-pages-preview" aria-label="Screenplay page preview">
   {Array.from({length:stats.pages},(_,pageIndex)=>{
    let consumed=0;const pageBlocks:Block[]=[];
    for(const block of blocks){const height=Math.max(1,block.text.split('\\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/68)),0));if(consumed>=pageIndex*55&&consumed<(pageIndex+1)*55)pageBlocks.push(block);consumed+=height;}
    return <div className="screenplay-page-preview" key={pageIndex}>
     {pageBlocks.map(block=><div key={block.id} className={'screenplay-line screenplay-line-'+block.kind}>{block.text||'\\u00a0'}</div>)}
     {!plain.trim()&&pageIndex===0&&<p className="screenplay-empty">Your screenplay page preview will appear here.</p>}
     <div className="screenplay-page-number">{pageIndex+1}.</div>
    </div>;
   })}
  </div>:<div className="screenplay-block-list">
   {!blocks.length&&<button type="button" className="screenplay-first-block" onClick={()=>insert('scene')}>+ Add your opening scene</button>}
   {blocks.map((block,index)=>{
    const item=elementButtons.find(option=>option.kind===block.kind)!;
    return <div key={block.id} className={'screenplay-block screenplay-block-'+block.kind+(activeId===block.id?' is-active':'')} onClick={()=>setActiveId(block.id)}>
     <div className="screenplay-block-meta"><span>{item.label}</span><div className="screenplay-block-controls">
      <button type="button" title="Move block up" disabled={index===0} onClick={()=>{const next=[...blocks];[next[index-1],next[index]]=[next[index],next[index-1]];commit(next);focusBlock(block.id);}}><ChevronUp size={13}/></button>
      <button type="button" title="Move block down" disabled={index===blocks.length-1} onClick={()=>{const next=[...blocks];[next[index+1],next[index]]=[next[index],next[index+1]];commit(next);focusBlock(block.id);}}><ChevronDown size={13}/></button>
      <select aria-label="Change screenplay element" value={block.kind} onChange={event=>changeKind(block.id,event.target.value as ElementKind)}>{elementButtons.map(option=><option key={option.kind} value={option.kind}>{option.label}</option>)}</select>
     </div></div>
     <textarea ref={node=>{inputRefs.current[block.id]=node;}} autoFocus={autoFocus&&index===0} rows={Math.max(1,Math.min(7,block.text.split('\\n').length,Math.ceil(Math.max(1,block.text.length)/72)))} value={block.text} onFocus={()=>setActiveId(block.id)} onChange={event=>changeText(block.id,event.target.value)} onKeyDown={event=>handleKeyDown(event,block,index)} spellCheck className="screenplay-block-input" placeholder={item.sample}/>
    </div>;
   })}
   <button type="button" className="screenplay-add-block" onClick={()=>insert('action')}><Plus size={14}/> Add next element</button>
  </div>}
  <div className="screenplay-editor-footer"><span>{stats.words.toLocaleString()} words</span><span>{stats.scenes} scenes</span><span>Approx. {stats.pages} screenplay page{stats.pages===1?'':'s'}</span><span>{stats.characters.toLocaleString()} characters</span></div>
  <p className="screenplay-editor-hint">Enter creates the next screenplay element. Tab cycles the selected block type; Shift+Tab cycles backwards. Shift+Enter adds a line inside an element. Use the element selector to change any block.</p>
 </div>;
}
