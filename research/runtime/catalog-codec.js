'use strict';
// Offline browser-native gzip catalogue decoder. Only immutable whole-book bytes
// are decoded here; the application still receives the same legacy book objects.
(function(scope){
  const FORMAT='jizi-book-gzip-v1',MAX_RAW=268435456,MAX_CHUNK=3*1024*1024;
  const need=(v,m)=>{if(!v)throw Error('字帖缓存：'+m)};
  const positive=n=>Number.isSafeInteger(n)&&n>0;
  const hex=b=>Array.from(new Uint8Array(b),a=>a.toString(16).padStart(2,'0')).join('');
  function descriptors(d,actualIds){
    need(d&&typeof d==='object'&&Array.isArray(d.books)&&d.books.length>0&&d.variants&&typeof d.variants==='object','缺少书帖目录');
    if(!Object.hasOwn(d,'format')){
      need(!actualIds||actualIds.length===0,'旧格式不应含压缩分段');
      return null;
    }
    need(d.format===FORMAT,'不支持的无损封装版本');
    const seenKeys=new Set(),seenChunks=new Set();
    for(const [i,b] of d.books.entries()){
      need(b&&typeof b.key==='string'&&b.key&&!seenKeys.has(b.key),'原帖编号重复或空缺');
      seenKeys.add(b.key);
      need(b.codec==='gzip'&&positive(b.rawBytes)&&b.rawBytes<=MAX_RAW&&positive(b.gzipBytes)&&b.gzipBytes<=MAX_RAW+65536&&/^[0-9a-f]{64}$/.test(b.rawSHA256)&&Array.isArray(b.chunks)&&b.chunks.length,'原帖封装信息不符 '+b.key);
      let sum=0;
      for(const [j,c] of b.chunks.entries()){
        const expected='jizi-book-'+i+'-part-'+j;
        need(c&&c.id===expected&&!seenChunks.has(c.id)&&positive(c.bytes)&&c.bytes<=MAX_CHUNK,'原帖分段信息不符 '+b.key);
        need(j===b.chunks.length-1||c.bytes===MAX_CHUNK,'原帖分段长度不符 '+b.key);
        seenChunks.add(c.id);sum+=c.bytes;
      }
      need(sum===b.gzipBytes,'原帖压缩总长度不符 '+b.key);
    }
    if(actualIds){
      need(Array.isArray(actualIds)&&new Set(actualIds).size===actualIds.length&&actualIds.length===seenChunks.size&&actualIds.every(id=>seenChunks.has(id)),'载荷分段缺失、重复或多余');
    }
    return d.books;
  }
  async function decode(manifest,{manifestSHA, getChunk,chunkIds,progress=()=>{},env=scope}={}){
    if(manifestSHA!=null){
      need(typeof manifest==='string'&&/^[0-9a-f]{64}$/.test(manifestSHA)&&manifest.length<=8*1024*1024,'目录密封信息不符');
      need(typeof env.TextEncoder==='function'&&env.crypto?.subtle?.digest,'浏览器不支持本地目录SHA-256校验，请用新版 Edge/Chrome');
      need(hex(await env.crypto.subtle.digest('SHA-256',new env.TextEncoder().encode(manifest)))===manifestSHA,'目录原UTF-8 SHA-256 校验失败');
    }
    let d;
    try{d=typeof manifest==='string'?JSON.parse(manifest):manifest}
    catch(e){throw Error('字帖缓存：目录 JSON 损坏',{cause:e})}
    const entries=descriptors(d,chunkIds);
    if(!entries){need(manifestSHA==null,'旧目录不应附新格式密封');return d}  // Older single-file JSON pages are unchanged.
    need(typeof manifest==='string'&&/^[0-9a-f]{64}$/.test(manifestSHA||''),'压缩目录缺少原UTF-8 SHA-256密封');
    need(typeof getChunk==='function','未提供本地字帖载荷');
    need(typeof env.DecompressionStream==='function'&&typeof env.ReadableStream==='function'&&typeof env.TextDecoder==='function'&&typeof env.atob==='function','浏览器不支持离线无损解压，请用新版 Edge/Chrome');
    need(env.crypto?.subtle?.digest,'浏览器不支持本地 SHA-256 校验，请用新版 Edge/Chrome');
    const books=[];
    for(const [i,b] of entries.entries()){
      progress({completed:i,total:entries.length,key:b.key});
      let j=0,compressed=0,offset=0,reader;
      try{
        const input=new env.ReadableStream({
          pull(controller){
            if(j===b.chunks.length){controller.close();return}
            const c=b.chunks[j++],encoded=getChunk(c.id);
            need(typeof encoded==='string'&&encoded.length===4*Math.ceil(c.bytes/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),'压缩分段缺失/损坏 '+c.id);
            const digits='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',mod=c.bytes%3;
            if(mod===0)need(!encoded.endsWith('='),'非末位分段不应补齐 '+c.id);
            else if(mod===1)need(encoded.endsWith('==')&&(digits.indexOf(encoded.at(-3))&15)===0,'非规范base64余位 '+c.id);
            else need(encoded.endsWith('=')&&!encoded.endsWith('==')&&(digits.indexOf(encoded.at(-2))&3)===0,'非规范base64余位 '+c.id);
            const binary=env.atob(encoded);
            need(binary.length===c.bytes,'压缩分段字节长度不符 '+c.id);
            const bytes=new Uint8Array(binary.length);
            for(let p=0;p<bytes.length;p++)bytes[p]=binary.charCodeAt(p);
            compressed+=bytes.length;controller.enqueue(bytes);
          }
        });
        const raw=new Uint8Array(b.rawBytes);
        reader=input.pipeThrough(new env.DecompressionStream('gzip')).getReader();
        while(true){
          const {done,value}=await reader.read();if(done)break;
          need(offset+value.length<=raw.length,'解压数据超出原册长度 '+b.key);
          raw.set(value,offset);offset+=value.length;
        }
        need(offset===raw.length&&j===b.chunks.length&&compressed===b.gzipBytes,'原册完整解压长度不符 '+b.key);
        need(hex(await env.crypto.subtle.digest('SHA-256',raw))===b.rawSHA256,'原册 SHA-256 校验失败 '+b.key);
        const text=new env.TextDecoder('utf-8',{fatal:true}).decode(raw);
        const book=JSON.parse(text);
        need(book&&book.key===b.key&&Array.isArray(book.rows),'原册内容或编号不符 '+b.key);
        books.push(book);
      }catch(e){
        try{if(reader)await reader.cancel()}catch{}
        throw Error('字帖缓存：第 '+(i+1)+'/'+entries.length+' 册「'+b.key+'」无法完整解压或校验：'+e.message,{cause:e});
      }
    }
    progress({completed:entries.length,total:entries.length,key:null});
    return {books,variants:d.variants};
  }
  const api={FORMAT,MAX_RAW,MAX_CHUNK,descriptors,decode};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(scope.Jizi)scope.Jizi.catalogue=api;
})(globalThis);
