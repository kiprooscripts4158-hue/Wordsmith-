import {useId} from 'react';

type Props={
 title:string;
 message:string;
 confirmLabel:string;
 cancelLabel?:string;
 busy?:boolean;
 destructive?:boolean;
 onCancel:()=>void;
 onConfirm:()=>void;
};

export default function WordsmithConfirmDialog({title,message,confirmLabel,cancelLabel='Cancel',busy=false,destructive=false,onCancel,onConfirm}:Props){
 const id=useId();
 return <div className="wordsmith-confirm-backdrop" role="presentation">
  <section className="wordsmith-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby={id+'-title'} aria-describedby={id+'-description'}>
   <div className="wordsmith-confirm-brand"><span className="wordsmith-confirm-mark">W</span><span>WORDSMITH<small>THE LITERARY HOUSE</small></span></div>
   <span className="wordsmith-confirm-kicker">PLEASE CONFIRM</span>
   <h2 id={id+'-title'}>{title}</h2>
   <p id={id+'-description'}>{message}</p>
   <div className="wordsmith-confirm-actions">
    <button type="button" className="wordsmith-confirm-cancel" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
    <button type="button" className={destructive?'wordsmith-confirm-delete':'wordsmith-confirm-primary'} onClick={onConfirm} disabled={busy}>{busy?'Working…':confirmLabel}</button>
   </div>
  </section>
 </div>;
}
