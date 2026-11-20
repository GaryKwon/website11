const DB='motion-lab-projects';
const STORE='projects';
const BACKUP_KEY='motion-lab-projects-fallback-v1';
let storageMode='indexeddb';

function fallbackOperation(method,arg){
  if(typeof localStorage==='undefined')throw Error('Local storage is unavailable: please export a JSON copy');
  let items=JSON.parse(localStorage.getItem(BACKUP_KEY)||'[]');
  if(!Array.isArray(items))items=[];
  if(method==='getAll')return items;
  if(method==='get')return items.find(item=>item.id===arg);
  if(method==='put'){
    const index=items.findIndex(item=>item.id===arg.id);
    if(index<0)items.push(arg);else items[index]=arg;
    localStorage.setItem(BACKUP_KEY,JSON.stringify(items));
    return arg.id;
  }
  if(method==='delete'){
    localStorage.setItem(BACKUP_KEY,JSON.stringify(items.filter(item=>item.id!==arg)));
    return undefined;
  }
  throw Error('Unsupported storage operation');
}


function db(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB,1);
    request.onupgradeneeded=()=>{
      const connection=request.result;
      if(!connection.objectStoreNames.contains(STORE))connection.createObjectStore(STORE,{keyPath:'id'});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||Error('Could not open local project storage'));
    request.onblocked=()=>reject(Error('Local storage is blocked by another open tab'));
  });
}

async function operation(method,arg){
  if(storageMode==='localstorage')return fallbackOperation(method,arg);
  let database;
  try{database=await db()}catch(error){
    if(error?.name==='SecurityError'||error?.name==='InvalidStateError'||(typeof indexedDB==='undefined')){storageMode='localstorage';return fallbackOperation(method,arg)}
    throw error;
  }
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=database.transaction(STORE,method==='get'||method==='getAll'?'readonly':'readwrite');
      const request=transaction.objectStore(STORE)[method](...(arg===undefined?[]:[arg]));
      let result;
      request.onsuccess=()=>{result=request.result};
      request.onerror=()=>reject(request.error||Error('Project storage operation failed'));
      transaction.oncomplete=()=>resolve(result);
      transaction.onerror=()=>reject(transaction.error||Error('Project transaction failed'));
      transaction.onabort=()=>reject(transaction.error||Error('Project transaction was canceled'));
    });
  }finally{database.close()}
}

export const projects={getAll:()=>operation('getAll'),get:id=>operation('get',id),put:value=>operation('put',value),delete:id=>operation('delete',id)};
export function safeJSON(data){
  if(!data||typeof data!=='object'||!['kinetic','particles','posters','algorithms'].includes(data.engine)||!data.state||typeof data.state!=='object'||Array.isArray(data.state))throw Error('Invalid MOTION LAB project JSON');
  return data;
}
