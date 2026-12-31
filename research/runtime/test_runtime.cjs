'use strict';
const A=require('node:assert/strict'),C=require('node:crypto'),z=require('node:zlib'),fs=require('node:fs'),os=require('node:os'),p=require('node:path');
const codec=require('./catalog-codec.js'),reader=require('./tools/catalog-bundle.cjs'),{construct,groups}=require('./outline-groups.cjs');
const hash=b=>C.createHash('sha256').update(b).digest('hex');
async function main(){
 const books=[{key:'generated-alpha',rows:[['甲'],['\u{20000}']]},{key:'generated-beta',rows:[['乙']]}];
 const chunks=new Map(),desc=[];
 for(const [i,b] of books.entries()){
  const raw=Buffer.from(JSON.stringify(b)),zip=z.gzipSync(raw),key='jizi-book-'+i+'-part-0';
  chunks.set(key,zip.toString('base64'));desc.push({key:b.key,codec:'gzip',rawBytes:raw.length,gzipBytes:zip.length,rawSHA256:hash(raw),chunks:[{id:key,bytes:zip.length}]});
 }
 const d={format:codec.FORMAT,books:desc,variants:{}},manifest=JSON.stringify(d),manifestSHA=hash(manifest),chunkIds=[...chunks.keys()];
 const cfg={manifestSHA,chunkIds,getChunk:id=>chunks.get(id)};const expected={books,variants:{}};
 A.deepEqual(await codec.decode(manifest,cfg),expected);
 A.deepEqual(await codec.decode(JSON.stringify(expected),{chunkIds:[]}),expected);
 await A.rejects(codec.decode(manifest+' ',cfg));
 await A.rejects(codec.decode(manifest,{...cfg,chunkIds:[chunkIds[0],chunkIds[0]]}));
 const bad=structuredClone(d);bad.books[0].rawSHA256='0'.repeat(64);const btext=JSON.stringify(bad);
 await A.rejects(codec.decode(btext,{...cfg,manifestSHA:hash(btext)}));
 await A.rejects(codec.decode(manifest,{...cfg,getChunk:id=>id===chunkIds[0]?'x':chunks.get(id)}));
 const htmlOf=(manifest,manifestSHA,chunks)=>[...chunks].map(([id,data])=>reader.BOTH+id+'">'+data+reader.END).concat('<script type="application/json" data-jizi-manifest-sha="'+manifestSHA+'" id="catalog">'+manifest+reader.END,'<script>void 0;</script>').join('\n');
 const dir=fs.mkdtempSync(p.join(os.tmpdir(),'jizi-stream-synthetic-'));
 try{
  const f=p.join(dir,'catalogue.html');fs.writeFileSync(f,htmlOf(manifest,manifestSHA,chunks));A.deepEqual(reader.unpackActual(reader.inspectBundle(f)),expected);
  // Noncanonical residual bits must fail both independent Node and browser decoder.
  const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',can=[...chunks].find(([,s])=>s.endsWith('='));
  if(can){const [id,s]=can,i=s.endsWith('==')?s.length-3:s.length-2,idx=chars.indexOf(s[i]);const alter=s.slice(0,i)+chars[idx|1]+s.slice(i+1);A.equal(Buffer.from(alter,'base64').compare(Buffer.from(s,'base64')),0);const copy=new Map(chunks);copy.set(id,alter);await A.rejects(codec.decode(manifest,{...cfg,getChunk:id=>copy.get(id)}));fs.writeFileSync(f,htmlOf(manifest,manifestSHA,copy));A.throws(()=>reader.unpackActual(reader.inspectBundle(f)),/canonical/)}
  else throw Error('fixture needs one padded gzip chunk');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
 const a=Uint8Array.from([255,0,255,255,0,0]),g=groups(a,3,2);
 A.equal(g[1],'M2 0L3 0L3 1L2 1Q2 0.5 2 0ZM0 0L1 0L1 2L0 2Q0 1 0 0Z');
 A.deepEqual(construct(a,3,2),{d:g[1],opacity:1});A.equal(groups(Uint8Array.from([0,17,255]),3,1,true)[1],'M1 0L2 0L2 1L1 1Q1 0.5 1 0Z');
 A.throws(()=>construct(Uint8Array.from([17]),1,1),/zero strong core/);
 A.throws(()=>construct(Uint8Array.from([254]),1,1),/non-indexed alpha/);
 console.log('Synthetic streamed catalogue browser/Node codec, canonical Base64 and raw SHA rejection, legacy data and exact pure outline groups PASS');
}
main().catch(e=>{console.error(e);process.exitCode=1});
