'use strict';
(function(J){
  // Keep draft images separate from lightweight catalogue reads. Each edit
  // writes the catalogue and its source pages in one IndexedDB transaction.
  function personalStore(dbFactory){
    const temp=new Map();
    let db=null;
    const stores=['books','sources'];
    const active=()=>!!db;
    function transaction(mode,action,group=stores){
      return new Promise((resolve,reject)=>{
        if(!db)return reject(Error('当前浏览器不允许保存，请导出备份。'));
        const tx=db.transaction(group,mode);
        let result;
        tx.oncomplete=()=>resolve(result?.result);
        tx.onabort=()=>reject(tx.error||Error('本机保存被中断。'));
        try{result=action(tx)}catch(err){tx.abort();reject(err)}
      });
    }
    async function open(){
      try{
        const idb=dbFactory?dbFactory():window.indexedDB;
        if(!idb)return [];
        db=await new Promise((resolve,reject)=>{
          const req=idb.open('jizi-private-manuscripts',1);
          req.onupgradeneeded=()=>{for(const name of stores)req.result.createObjectStore(name)};
          req.onsuccess=()=>resolve(req.result);
          req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('本机字帖库正在使用。'));
        });
        db.onversionchange=()=>{db?.close();db=null};
        const items=await transaction('readonly',tx=>tx.objectStore('books').getAll(),['books']);
        return items.sort((a,b)=>a.created-b.created);
      }catch{db?.close();db=null;return []}
    }
    async function save(book,record,persist){
      // A failed edit must leave the last working copy intact.
      if(persist){
        await transaction('readwrite',tx=>{
          tx.objectStore('books').put(book,book.key);
          tx.objectStore('sources').put(record,book.key);
        });
        temp.delete(book.key);
      }else temp.set(book.key,record);
    }
    const source=async key=>{
      if(temp.has(key))return structuredClone(temp.get(key));
      return transaction('readonly',tx=>tx.objectStore('sources').get(key),['sources']);
    };
    async function remove(key){
      if(temp.delete(key))return;
      await transaction('readwrite',tx=>{
        for(const store of stores)tx.objectStore(store).delete(key);
      });
    }
    return {open,active,source,save,remove,temporary:key=>temp.has(key)};
  }
  J.personalStore=personalStore;
})(globalThis.Jizi);
