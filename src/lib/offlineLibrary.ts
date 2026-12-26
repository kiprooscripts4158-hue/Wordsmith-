export type OfflineWork = {
 work_id:string;
 title:string;
 category:string;
 author:string;
 summary:string;
 body:string;
 cover:string;
 published_at:string;
 offline_saved_at?:string;
};

const DB_NAME='wordsmith-offline-library';
const DB_VERSION=3;
const STORE='works';
const CATALOGUE_STORE='catalogue';
const ACTIVITY_STORE='reading-activity';
export type CatalogueSnapshot={works:OfflineWork[];refreshedAt:string};

function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==='undefined'){reject(new Error('Offline storage is not available in this browser.'));return;}
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'work_id'});
    if(!db.objectStoreNames.contains(CATALOGUE_STORE))db.createObjectStore(CATALOGUE_STORE,{keyPath:'id'});
   if(!db.objectStoreNames.contains(ACTIVITY_STORE))db.createObjectStore(ACTIVITY_STORE,{keyPath:'id'});
  };
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error??new Error('Offline library could not be opened.'));
  request.onblocked=()=>reject(new Error('Close other WORDSMITH tabs to finish updating offline storage.'));
 });
}

export async function saveOfflineWork(work:OfflineWork):Promise<void>{
 const db=await openDatabase();
 try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite');
   tx.objectStore(STORE).put({...work,offline_saved_at:new Date().toISOString()});
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>reject(tx.error??new Error('This work could not be saved offline.'));
   tx.onabort=()=>reject(tx.error??new Error('Offline save was cancelled.'));
  });
 }finally{db.close();}
}

export async function removeOfflineWork(workId:string):Promise<void>{
 const db=await openDatabase();
 try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite');
   tx.objectStore(STORE).delete(workId);
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>reject(tx.error??new Error('This offline copy could not be removed.'));
   tx.onabort=()=>reject(tx.error??new Error('Offline removal was cancelled.'));
  });
 }finally{db.close();}
}

export async function getOfflineWorks():Promise<OfflineWork[]>{
 const db=await openDatabase();
 try{
  return await new Promise<OfflineWork[]>((resolve,reject)=>{
   const tx=db.transaction(STORE,'readonly');
   const request=tx.objectStore(STORE).getAll();
   request.onsuccess=()=>resolve((request.result??[]) as OfflineWork[]);
   request.onerror=()=>reject(request.error??new Error('Offline library could not be read.'));
  });
 }finally{db.close();}
}

export async function saveCatalogueSnapshot(works:OfflineWork[]):Promise<void>{
 const db=await openDatabase();
 try{await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(CATALOGUE_STORE,'readwrite');tx.objectStore(CATALOGUE_STORE).put({id:'published',works,refreshedAt:new Date().toISOString()});
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error??new Error('The catalogue snapshot could not be saved.'));tx.onabort=()=>reject(tx.error??new Error('The catalogue snapshot save was cancelled.'));
 });}finally{db.close();}
}

export async function getCatalogueSnapshot():Promise<CatalogueSnapshot|null>{
 const db=await openDatabase();
 try{return await new Promise<CatalogueSnapshot|null>((resolve,reject)=>{
  const tx=db.transaction(CATALOGUE_STORE,'readonly');const request=tx.objectStore(CATALOGUE_STORE).get('published');
  request.onsuccess=()=>{const row=request.result as {works?:OfflineWork[];refreshedAt?:string}|undefined;resolve(row?.works?{works:row.works,refreshedAt:row.refreshedAt??''}:null);};
  request.onerror=()=>reject(request.error??new Error('The saved catalogue could not be read.'));
 });}finally{db.close();}
}

export async function hasOfflineWork(workId:string):Promise<boolean>{
 const db=await openDatabase();
 try{
  return await new Promise<boolean>((resolve,reject)=>{
   const tx=db.transaction(STORE,'readonly');
   const request=tx.objectStore(STORE).count(workId);
   request.onsuccess=()=>resolve(request.result>0);
   request.onerror=()=>reject(request.error??new Error('Offline status could not be checked.'));
  });
 }finally{db.close();}
}

export type PendingReadingActivity={id:string;user_id:string;work_id:string;activity_date:string;seconds_read:number;created_at:string};
const localActivityDate=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
export async function queueReadingActivity(userId:string,workId:string,seconds:number):Promise<PendingReadingActivity>{
 const event:PendingReadingActivity={id:crypto.randomUUID(),user_id:userId,work_id:workId,activity_date:localActivityDate(),seconds_read:Math.max(1,Math.min(300,Math.round(seconds))),created_at:new Date().toISOString()};
 const db=await openDatabase();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(ACTIVITY_STORE,'readwrite');tx.objectStore(ACTIVITY_STORE).put(event);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error??new Error('Reading activity could not be saved for sync.'));tx.onabort=()=>reject(tx.error??new Error('Reading activity save was cancelled.'));});}finally{db.close();}return event;
}
export async function getPendingReadingActivity(userId?:string):Promise<PendingReadingActivity[]>{
 const db=await openDatabase();try{return await new Promise<PendingReadingActivity[]>((resolve,reject)=>{const tx=db.transaction(ACTIVITY_STORE,'readonly');const request=tx.objectStore(ACTIVITY_STORE).getAll();request.onsuccess=()=>{const rows=(request.result??[]) as PendingReadingActivity[];resolve(userId?rows.filter(row=>row.user_id===userId):rows);};request.onerror=()=>reject(request.error??new Error('Pending reading activity could not be read.'));});}finally{db.close();}
}
export async function removePendingReadingActivity(ids:string[]):Promise<void>{
 if(!ids.length)return;const db=await openDatabase();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(ACTIVITY_STORE,'readwrite');const store=tx.objectStore(ACTIVITY_STORE);ids.forEach(id=>store.delete(id));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error??new Error('Synced reading activity could not be cleared.'));tx.onabort=()=>reject(tx.error??new Error('Reading activity cleanup was cancelled.'));});}finally{db.close();}
}
