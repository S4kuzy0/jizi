'use strict';
// Node-only independent reader for the actual offline HTML stream. No book
// payload (or browser implementation) is trusted merely because it parsed.
const fs=require('node:fs'),z=require('node:zlib'),C=require('node:crypto'),assert=require('node:assert/strict'),P=require('node:path');
const codec=require('../catalog-codec.js'),sha=b=>C.createHash('sha256').update(b).digest('hex');
const BOTH='<script type="application/octet-stream" data-jizi-book="true" id="',CAT='<script type="application/json" id="catalog">',END='</script>';
function inspectBundle(file){
  const chunks=new Map(),parts=[],hash=C.createHash('sha256'),fd=fs.openSync(file,'r'),scratch=Buffer.allocUnsafe(1024*1024);
  let pending=[],size=0,manifest=null,manifestSHA=null,bytes=0,lines=0;
  function line(buf,newline){
    const s=buf.toString('utf8'),eol=newline?'\n':'';
    if(s.startsWith(BOTH)){
      const idEnd=s.indexOf('">',BOTH.length),id=s.slice(BOTH.length,idEnd);
      assert.ok(idEnd>BOTH.length&&/^jizi-book-\d+-part-\d+$/.test(id)&&s.endsWith(END)&&!chunks.has(id),'actual embedded payload header');
      const b64=s.slice(idEnd+2,-END.length);
      assert.ok(b64.length>0&&b64.length<=4*Math.ceil(codec.MAX_CHUNK/3),'actual embedded chunk length');
      chunks.set(id,b64);parts.push(s.slice(0,idEnd+2)+END+eol);
    }else if(s.startsWith(CAT)||s.startsWith('<script type="application/json" data-jizi-manifest-sha="')){
      const open=s.startsWith(CAT)?CAT:s.match(/^<script type="application\/json" data-jizi-manifest-sha="([0-9a-f]{64})" id="catalog">/)?.[0];
      assert.ok(open&&manifest===null&&s.endsWith(END),'one catalogue HTML tag');
      manifest=s.slice(open.length,-END.length);manifestSHA=s.startsWith(CAT)?null:open.match(/manifest-sha="([0-9a-f]{64})"/)[1];
      if(manifestSHA)assert.equal(sha(Buffer.from(manifest,'utf8')),manifestSHA,'actual raw UTF8 manifest seal');
      parts.push(open+END+eol);
    }else parts.push(s+eol);
    lines++;
  }
  try{
    for(let n;(n=fs.readSync(fd,scratch,0,scratch.length,null))>0;){
      const raw=scratch.subarray(0,n);hash.update(raw);bytes+=n;
      let offset=0;
      while(offset<n){
        const j=raw.indexOf(10,offset);
        if(j<0){const b=Buffer.from(raw.subarray(offset));pending.push(b);size+=b.length;break}
        const b=raw.subarray(offset,j);size+=b.length;
        if(pending.length){pending.push(Buffer.from(b));line(Buffer.concat(pending,size),true)}else line(b,true);
        pending=[];size=0;offset=j+1;
      }
    }
    if(size)line(Buffer.concat(pending,size),false);
  }finally{fs.closeSync(fd)}
  assert.ok(manifest!==null,'actual catalogue manifest exists');
  const skeleton=parts.join(''),end=skeleton.indexOf('id="catalog">')+'id="catalog">'.length;
  const codeAt=skeleton.indexOf('<script>',end)+8,last=skeleton.lastIndexOf('</script>');
  assert.ok(end>='id="catalog">'.length&&codeAt>8&&last>codeAt,'actual runtime script');
  return{file:P.resolve(file),sha:hash.digest('hex'),bytes,lines,manifest,manifestSHA,chunks,skeleton,code:skeleton.slice(codeAt,last)};
}
function unpackActual(bundle){
  const d=JSON.parse(bundle.manifest),entries=codec.descriptors(d,[...bundle.chunks.keys()]);
  if(!entries){assert.equal(bundle.manifestSHA,null);return d}
  assert.ok(bundle.manifestSHA&&sha(Buffer.from(bundle.manifest,'utf8'))===bundle.manifestSHA,'actual immutable manifest seal');
  const books=[];
  for(const b of entries){
    const zipped=Buffer.concat(b.chunks.map(c=>{
      const s=bundle.chunks.get(c.id);assert.ok(typeof s==='string'&&s.length===4*Math.ceil(c.bytes/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),'actual chunk exists and is base64 '+c.id);
      const q=Buffer.from(s,'base64');assert.equal(q.length,c.bytes,'actual chunk byte count '+c.id);assert.equal(q.toString('base64'),s,'canonical embedded base64 '+c.id);return q;
    }),b.gzipBytes);
    const raw=z.gunzipSync(zipped,{maxOutputLength:b.rawBytes});
    assert.equal(raw.length,b.rawBytes,b.key);assert.equal(sha(raw),b.rawSHA256,b.key);
    const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);const book=JSON.parse(text);
    assert.equal(book.key,b.key);assert.ok(Array.isArray(book.rows));books.push(book);
  }
  return {books,variants:d.variants};
}
function hydrateDOM(w,bundle,override){
  // Strictly feed the ORIGINAL encoded DOM payload to the page's own loader,
  // not already-decoded JSON. Standard Node Web APIs emulate their browser twins.
  for(const n of ['ReadableStream','DecompressionStream','TextDecoder','TextEncoder','atob'])w[n]=globalThis[n];
  Object.defineProperty(w,'crypto',{value:globalThis.crypto,configurable:true});
  const doc=w.document,cat=doc.getElementById('catalog');assert.ok(cat);
  if(override!==undefined){
    for(const id of bundle.chunks.keys())doc.getElementById(id)?.remove();cat.removeAttribute('data-jizi-manifest-sha');cat.textContent=override;
  }else{
    for(const [id,s] of bundle.chunks){const el=doc.getElementById(id);assert.ok(el,id);el.textContent=s;}
    cat.textContent=bundle.manifest;
  }
  bundle.chunks.clear();
}
module.exports={inspectBundle,unpackActual,hydrateDOM,BOTH,CAT,END};
