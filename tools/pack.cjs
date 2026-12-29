'use strict';
// Convert each ink mask into a small transparent indexed PNG. Store each plate
// separately from the page, so a normal build never needs the original scans.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {deserialize}=require('node:v8');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const OpenCC=require('opencc-js');
const root=process.argv[2], out=process.argv[4]||path.join(__dirname,'..','字库');
fs.mkdirSync(out,{recursive:true});
function write(name,v){
  const data=z.gzipSync(JSON.stringify(v),{level:9});
  fs.writeFileSync(path.join(out,name+'.json.gz'),data);
  console.log(name,v.rows?.length||Object.keys(v).length,data.length);
}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function pack(name,data=Buffer.alloc(0)){
  const block=Buffer.concat([Buffer.from(name),data]);
  return Buffer.concat([u32(data.length),block,u32(z.crc32(block))]);
}
const rgb=[36,32,27];
function png(w,h,buf,mono){
  const bits=mono?1:4, levels=(1<<bits)-1;
  const stride=1+Math.ceil(w*bits/8),data=Buffer.alloc(stride*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=Math.round(buf[y*w+x]*levels/255), bit=x*bits;
    data[y*stride+1+(bit>>3)]|=a<<(8-bits-(bit%8));
  }
  const head=Buffer.concat([u32(w),u32(h),Buffer.from([bits,3,0,0,0])]);
  const entries=Array.from({length:levels+1},(_,i)=>i);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),pack('IHDR',head),
    pack('PLTE',Buffer.from(entries.flatMap(()=>rgb))),
    pack('tRNS',Buffer.from(entries.map(i=>Math.round(i/levels*255)))),
    pack('IDAT',z.deflateSync(data,{level:8})),pack('IEND')]).toString('base64');
}
require('../src/compose.js');
require('../src/vector.js');
require('../src/ink.js');
const {metrics}=globalThis.Jizi.scan;
function record(g,slot,mono=false){
  const {ch,x,y,w,h,order,buf}=g;
  const row=[ch,slot,order,x,y,w,h,metrics(g),png(w,h,buf,mono)];
  if(g.edge)row.push(g.edge);
  return row;
}
function manuscripts(){
  const rows=deserialize(fs.readFileSync(path.join(root,'ink.bin')));
  const builtIn=['chibi','qian','shitie','luoshen','letter','lanting','shusu','ting','yong','xi','lian','letter2','letter8','letter10'];
  const works=require('./works.json'),additions=works.map(work=>[work.key,work.key]);
  for(const [book,key] of [...builtIn.entries(),...additions]){
    const data={lines:[],rows:[]};
    for(const l of rows){
      if(l.col[0].book!==book)continue;
      const g=l.col[0],index=data.lines.length;
      data.lines.push([g.page,book===3||book===5?index+1:g.line,l.cx,l.top,l.bottom,l.s,l.jpg.toString('base64')]);
      for(const a of l.col)if(!a.skip)data.rows.push(record(a,index));
    }
    if(!data.rows.length)throw Error('missing original '+key);
    if(works.find(b=>b.key===key)?.traceAll){
      const {alpha}=require('./svg-pack.cjs');
      data.outlines={};
      for(const [ch,line,order,,,w,h,,png] of data.rows){
        const id=line+'/'+order;
        data.outlines[id]=globalThis.Jizi.traceInk(alpha({id:key+'/'+id+' '+ch,w,h,png}),w,h);
      }
    }
    write(key,data);
  }
}
// The community collection is an attributed style index. It does not establish
// the source work of an individual glyph. Keep its rows out of manuscript counts.
async function styles(){
  const listed=JSON.parse(fs.readFileSync(path.join(root,'fallback.json'),'utf8'));
  const keys=require('../src/sources.cjs').filter(b=>b.source==='style').map(b=>b.key), ctx=createCanvas(512,512).getContext('2d');
  for(let j=0;j<keys.length;j++){
    const data={lines:[],rows:[]};
    for(const [ch,k,name] of listed){
      if(k!==j||!/^\p{Script=Han}$/u.test(ch))continue;
      if(!/^\d+$/.test(name))throw Error('invalid reference');
      const im=await loadImage(path.join(root,'gif',name+'.gif')),w=im.width,h=im.height;
      if(w>512||h>512)throw Error('glyph too large');
      ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(im,0,0);
      const pixels=ctx.getImageData(0,0,w,h).data;
      const buf=Buffer.alloc(w*h);
      let ink=0;
      for(let i=0;i<buf.length;i++)if(pixels[4*i]<128){buf[i]=255;ink++}
      if(!ink||ink>=w*h*.95)continue;
      data.rows.push(record({ch,order:0,x:0,y:0,w,h,buf},+name,true));
    }
    write(keys[j],data);
  }
  fs.copyFileSync(path.join(root,'LICENSE.txt'),path.join(out,'Apache-2.0.txt'));
}
function mapping(){
  const cn=OpenCC.Converter({from:'tw',to:'cn'}),tw=OpenCC.Converter({from:'cn',to:'tw'});
  const map={};
  for(let code=0x3400;code<=0x9fff;code++){
    const ch=String.fromCharCode(code),key=cn(ch),alt=tw(ch);
    if(ch!==key||ch!==alt)map[ch]=[key,alt];
  }
  write('variants',map);
}
async function main(){
  const mode=process.argv[3]||'all';
  if(mode!=='styles')manuscripts();
  if(mode!=='works'){mapping();await styles()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
