'use strict';
// node tools/svg-pack.cjs NEW_DIRECTORY [--works|--styles] [--sample]
// Only the built-in library is read. No browser state or personal books are used.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {library}=require('../build.cjs');
require('../src/compose.js');
require('../src/vector.js');
const J=globalThis.Jizi;
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8').replace(/\r\n/g,'\n');

// Decode the precise indexed PNG format produced by tools/pack.cjs. The palette
// holds one ink colour. Each sub-byte index selects its opacity in tRNS.
function alpha({id,png,w,h}){
  const data=Buffer.from(png,'base64');
  const invalid=()=>{throw Error('字图格式不符 '+id)};
  let pos=8;
  function chunk(tag){
    const n=data.readUInt32BE(pos),start=pos+8,end=start+n;
    if(end+4>data.length||data.toString('ascii',pos+4,start)!==tag||
      z.crc32(data.subarray(pos+4,end))!==data.readUInt32BE(end))invalid();
    pos=end+4;
    return data.subarray(start,end);
  }
  if(data.toString('hex',0,8)!=='89504e470d0a1a0a')invalid();
  const head=chunk('IHDR'),bits=head[8],mask=(1<<bits)-1;
  if(head.length!==13||head.readUInt32BE(0)!==w||head.readUInt32BE(4)!==h||
    ![1,4].includes(bits)||head[9]!==3||head[10]||head[11]||head[12])invalid();
  if(chunk('PLTE').length!==3*(mask+1))invalid();
  const table=chunk('tRNS'),stride=1+Math.ceil(w*bits/8);
  const rows=z.inflateSync(chunk('IDAT'),{maxOutputLength:stride*h});
  if(table.length!==mask+1||rows.length!==stride*h||chunk('IEND').length||pos!==data.length)invalid();
  const out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
    const row=y*stride;
    if(rows[row]!==0)invalid();
    for(let x=0;x<w;x++){
      const bit=x*bits,byte=rows[row+1+(bit>>3)];
      out[y*w+x]=table[(byte>>(8-bits-(bit&7)))&mask];
    }
  }
  return out;
}

// PKWARE APPNOTE 4.3.14–16. The glyphs fit in 32-bit offsets. Only the
// number of entries in the styles package needs the ZIP64 directory records.
function footer(count,size,offset){
  const end=Buffer.alloc(22),n=Math.min(count,0xffff);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(n,8);
  end.writeUInt16LE(n,10);
  end.writeUInt32LE(size,12);
  end.writeUInt32LE(offset,16);
  if(count<0xffff)return end;
  const record=Buffer.alloc(56),locator=Buffer.alloc(20);
  record.writeUInt32LE(0x06064b50);
  record.writeBigUInt64LE(44n,4);
  record.writeUInt16LE(45,12);
  record.writeUInt16LE(45,14);
  record.writeBigUInt64LE(BigInt(count),24);
  record.writeBigUInt64LE(BigInt(count),32);
  record.writeBigUInt64LE(BigInt(size),40);
  record.writeBigUInt64LE(BigInt(offset),48);
  locator.writeUInt32LE(0x07064b50);
  locator.writeBigUInt64LE(BigInt(offset+size),8);
  locator.writeUInt32LE(1,16);
  return Buffer.concat([record,locator,end]);
}
function component(name){
  if(!name||/[\\/:*?"<>|\x00-\x1f]|[. ]$/.test(name)||
    /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw Error('文件名不可用 '+name);
  return name;
}
function zip(file,entries){
  const fd=fs.openSync(file,'wx'),central=[],seen=new Set();
  let offset=0;
  try{
    for(const [name,text] of entries){
      const key=name.normalize('NFC').toLowerCase();
      if(seen.has(key))throw Error('重复路径 '+name);
      seen.add(key);
      const filename=Buffer.from(name),raw=Buffer.from(text),body=z.deflateRawSync(raw);
      const local=Buffer.alloc(30),entry=Buffer.alloc(46+filename.length);
      local.writeUInt32LE(0x04034b50);
      local.writeUInt16LE(20,4);
      local.writeUInt16LE(0x800,6); // UTF-8
      local.writeUInt16LE(8,8);     // Deflate
      local.writeUInt16LE(0x21,12); // 1980-01-01 for reproducible builds
      local.writeUInt32LE(z.crc32(raw),14);
      local.writeUInt32LE(body.length,18);
      local.writeUInt32LE(raw.length,22);
      local.writeUInt16LE(filename.length,26);
      entry.writeUInt32LE(0x02014b50);
      entry.writeUInt16LE(20,4);
      local.copy(entry,6,4,30); // Same method, timestamp, CRC and lengths.
      entry.writeUInt32LE(offset,42);
      filename.copy(entry,46);
      central.push(entry);
      offset+=local.length+filename.length+body.length;
      if(offset>=0xffffffff)throw Error('压缩包超过 32 位偏移范围，请缩小分组');
      fs.writeFileSync(fd,Buffer.concat([local,filename,body]));
    }
    const directory=Buffer.concat(central);
    fs.writeFileSync(fd,directory);
    fs.writeFileSync(fd,footer(central.length,directory.length,offset));
  }finally{fs.closeSync(fd)}
}

function notes(books,real,count,sample){
  const text=[
    '集字 · '+(real?'原帖':'字库')+'单字 SVG'+(sample?'（抽样）':''),
    books.length+(real?' 件原帖及独立段落':' 款字库')+'，共 '+count+' 个字例。',
    '用表格软件打开「字形索引.csv」，按字、书体、书家或来源筛选。相对路径从解压目录起算。',
    sample?'每个来源抽取首、中、末三个字例。':'同字的每个字例单独保留。',
    '编号沿用集字的逐字出处，文件名将其中的斜线改为短横线。',
    '字图经分字、去底并沿墨迹描摹成矢量轮廓。宽高采用原字图坐标，淡墨字按原图墨量调整整字透明度。小字、连笔及残损处可能有差异。',
    real?'图版页、原列和字序对应采录位置。图版原始署名见「图版署名.md」。分享时请附署名、来源、许可链接和改动说明。':
      '书家和书体沿用风格标签，单字原帖和图像权属未逐一核定。部分字经过校读，原索引字保留上游字头。字库图号对应原 GIF 文件。',
    real?'国立故宫博物院（台北）图版及文字按 CC BY 4.0 使用。两份维基共享资源图版据文件页列为公有领域。':
      '字库合辑与索引按上游 Apache License 2.0 分发，见「Apache-2.0.txt」。本项目选取字图、重建索引并转换为 SVG。',
    real?'https://creativecommons.org/licenses/by/4.0/':'https://github.com/zhuojg/chinese-calligraphy-dataset'
  ];
  for(const b of books)text.push('',b.key+' · '+b.script+' · '+b.artist+' · '+b.name,
    ...[b.label,b.credit,b.note,b.url,b.scan!==b.url&&b.scan,b.licence].filter(Boolean));
  return '\ufeff'+text.join('\r\n')+'\r\n';
}
const csv=fields=>fields.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')+'\r\n';
function* contents(groups,real,sample){
  const books=Array.from(groups.keys()).filter(b=>b.real===real);
  const total=books.reduce((n,b)=>n+groups.get(b).length,0);
  const csvRows=['\ufeff'+csv(['字','书体','书家','来源','编号','相对路径','原索引字','图版页','原列','字序','字库图号','宽','高'])];
  const start=Date.now(),dirs=new Set();
  let count=0;
  yield ['使用说明与来源.txt',notes(books,real,total,sample)];
  yield real?['图版署名.md',read('docs/图版署名.md')]:['Apache-2.0.txt',read('字库/Apache-2.0.txt')];
  for(const b of books){
    let dir=[b.script,b.artist,b.name].map(component).join('/');
    if(dirs.has(dir))dir+='（'+component(b.key)+'）';
    dirs.add(dir);
    for(const g of groups.get(b)){
      const ink=J.traceInk(alpha(g),g.w,g.h),{d}=ink;
      if(!d||!/^M.*Z$/.test(d)||/NaN|Infinity/.test(d)||!(ink.opacity>0&&ink.opacity<=1))throw Error('无效轮廓 '+g.id);
      const file=dir+'/'+component(g.form+'-'+g.id.replaceAll('/','-')+'.svg');
      csvRows.push(csv([g.form,b.script,b.artist,b.name,g.id,file,g.ch,
        g.src?.[0],g.src?.[1],real?g.order:'',real?'':g.line,g.w,g.h]));
      yield [file,J.glyphSVG(g,ink)];
      count++;
      if(count%5000===0||count===total)
        console.log(real?'原帖':'字库',count+'/'+total,((Date.now()-start)/1000).toFixed(1)+' s');
    }
  }
  yield ['字形索引.csv',csvRows.join('')];
}
function main([out,...flags]){
  const works=flags.includes('--works'),styles=flags.includes('--styles'),sample=flags.includes('--sample');
  if(!out||out.startsWith('-')||works&&styles||flags.some(x=>!['--works','--styles','--sample'].includes(x)))
    throw Error('用法 node tools/svg-pack.cjs 新目录 [--works|--styles] [--sample]');
  fs.mkdirSync(out); // Refuse even an empty existing directory.
  const lib=J.library(library(!works)),groups=Map.groupBy(lib.byId.values(),g=>g.book);
  if(sample)for(const [b,rows] of groups)
    groups.set(b,[...new Set([rows[0],rows[Math.floor(rows.length/2)],rows.at(-1)])]);
  for(const real of styles?[false]:works?[true]:[true,false]){
    const name='jizi-svg-'+(real?'works':'styles')+(sample?'-sample':'')+'.zip';
    zip(path.join(out,name),contents(groups,real,sample));
    console.log(name);
  }
}
if(require.main===module)main(process.argv.slice(2));
module.exports={alpha};
