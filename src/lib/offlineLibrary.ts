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
const DB_VERSION=2;
const STORE='works';
const CATALOGUE_STORE='catalogue';
export type CatalogueSnapshot={works:OfflineWork[];refreshedAt:string};

function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==='undefined'){reject(new Error('Offline storage is not available in this browser.'));return;}
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'work_id'});
    if(!db.objectStoreNames.contains(CATALOGUE_STORE))db.createObjectStore(CATALOGUE_STORE,{keyPath:'id'});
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
