'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const review=require('./review.json');
const cols=(a,n,d)=>Array.from({length:n},(_,i)=>Math.round(a-i*d));
// Original plate pixels. The axes describe whole columns, not equal sized
// characters. Preserve the source coordinate system when handling a fold.
const clericalAxes=[
  [1276,846,436], [2566,2151,1710,1267,852,433], [2580,2143,1694,1242,817,419],
  [2530,2129,1717,1299,885,456], [2593,2170,1724,1266,853,442], [2572,2123,1699,1261,829,425],
  [2529,2114,1692,1266,849,438], [2581,2131,1701,1284,867,442], [2567,2120,1706,1287,870,442],
  [2566,2097,1670,1256,844,435], [2496,2076,1676,1275,861,438], [2499,2066,1669,1277,853,432],
  [2502,2079,1684,1289,857,434], [2550,2141,1709,1294,900,486], [2538,2125,1706,1286,876,479],
  [2548,2112,1687,1279,884,484], [2531,2122,1702,1284,877,481], [2531,2100,1675,1261,855,472],
  [2528,2117,1691,1273,860,478], [2545,2128,1689,1262,853,475], [2529,2117,1693,1265,861,451]
];
const notes={
  3:[1370,1310,1256,1192,1130,1068,1002,934,869,804,732,668,602,527],
  9:[1338,1284,1236,1183,1130,1076,1026,973,919,864,811,759,706,652,598,548,495,442,390,343],
  11:[1249,1198,1145,1091,1034,979,921,862,813,759,704,648,588,530,473]
};
const settings={
  n:{key:'letters',half:47,start:478,end:1616,cut:158,axes:i=>notes[i].map(x=>Math.round(x/.545))},
  y:{book:8,key:'yong',half:78,start:326,end:1888,cut:169,
    axes:i=>[...cols(i===6?2380:2413,6,154),...cols(i===6?1427:1387,6,154)].slice(i===1?2:0,i===8?2:12)},
  x:{book:9,key:'xi',half:207,start:502,end:1950,cut:157,
    axes:i=>clericalAxes[i-1]},
  b:{book:10,key:'lian',half:229,start:100,end:2946,cut:153,
    axes:()=>[1578,661]},
  h:{book:7,key:'ting',half:55,start:312,end:1912,cut:165,
    axes:i=>i===2?[...cols(2280,7,110),...cols(1425,9,111)]:
      [...cols(2510,9,110),...cols(1425,9,111)].slice(0,i===5?6:18)}
};
function makeInk(ctx,x,y,w,h,cut){
  const rgba=ctx.getImageData(x,y,w,h).data,ink=new Uint8ClampedArray(w*h);
  for(let i=0;i<ink.length;i++){
    const r=rgba[i*4],g=rgba[i*4+1];
    if(r-g>42&&r>102)continue;
    ink[i]=(cut-(g<92?Math.min(r,g+17):Math.max(r,g)))*3.2;
  }
  return ink;
}
async function append(input,results,{seam,crop,cuts,minAt}){
  const rows=fs.readFileSync(path.join(__dirname,'plates.txt'),'utf8').trim().split(/\r?\n/);
  for(const row of rows){
    if(!row||row.startsWith('#'))continue;
    const [id,...words]=row.split(/\s+/),i=+id.slice(1),k=id[0];
    const {key,half,start,end,cut,axes}=settings[k],centers=axes(i);
    const book=k==='n'?({3:11,9:12,11:13})[i]:settings[k].book;
    const image=await loadImage(path.join(input,key,(i-1)+'.jpg'));
    const width=k==='n'?i===3?3064:3072:k==='b'?2289:3058;
    const height=k==='n'?i===3?2284:2279:k==='b'?3058:2289;
    if(centers.length!==words.length||image.width!==width||image.height!==height)
      throw Error('plate mismatch '+id);
    const ctx=createCanvas(image.width,image.height).getContext('2d');
    ctx.drawImage(image,0,0);
    for(const [j,s] of words.entries()){
      // Column 6 on leaf 7 of Zhao Yong's album was replaced by Miao Yuezao.
      if(s==='-')continue;
      const label=id+'-'+(j+1),r=review[label]||{},cx=centers[j];
      const top=r.top??(id==='h4'?362:id==='n11'?528:start);
      const bottom=r.end??(label==='x11-2'?1488:label==='y8-2'?918:id==='h4'?1944:end);
      const buffer=k==='x'?75:40,x0=cx-half-buffer,w=2*(half+buffer),h=bottom-top;
      const ink=makeInk(ctx,x0,top,w,h,r.cut??cut),vy=new Float32Array(h);
      const edge=side=>{
        const b=centers[j-side],mid=b&&Math.abs(b-cx)<half*2.36?(b+cx)/2:cx+side*half;
        if(mid-x0<24||mid-x0>w-25)throw Error('column edge '+label);
        return seam(ink,w,h,mid-x0,mid-x0);
      };
      const left=edge(-1),right=edge(1);
      for(let y=0;y<h;y++){
        ink.fill(0,y*w,y*w+left[y]);ink.fill(0,y*w+right[y],(y+1)*w);
      }
      for(const [x1,y1,x2,y2] of r.erase||[]){
        for(let y=Math.max(top,y1);y<Math.min(bottom,y2);y++)
          ink.fill(0,(y-top)*w+Math.max(0,x1-x0),(y-top)*w+Math.min(w,x2-x0));
      }
      for(let p=0;p<ink.length;p++)if(ink[p]>90)vy[Math.floor(p/w)]++;
      if(!vy.some(n=>n>5))throw Error('no ink '+label);
      const ys=r.bounds?[0,...r.bounds.map(y=>y-top),h]:cuts(vy,s.length);
      if(ys.length!==s.length+1)throw Error('count '+label+' '+ys.length+' for '+s.length);
      for(const [at,y] of Object.entries(r.split||{}))ys[at]=minAt(vy,y-top,6,6);
      if(ys.some((v,i)=>i&&ys[i-1]>=v))throw Error('cut order '+label);
      const col=[];
      for(let n=0;n<s.length;n++){
        if(s[n]==='·'||r.skip?.includes(n+1))continue;
        const item=crop(ink,w,h,ys[n],ys[n+1]);
        if(!item)throw Error('empty '+label+' '+(n+1)+' '+s[n]);
        const {x,y,w:gw,h:gh,buf}=item;
        col.push({key:label+'-'+(n+1),ch:s[n],book,page:i,line:j+1,order:n+1,
          x:x+x0,y:y+top,w:gw,h:gh,buf});
      }
      const strip=createCanvas(108,Math.round(108*h/(2*half))),g=strip.getContext('2d');
      g.imageSmoothingQuality='high';
      g.drawImage(image,cx-half,top,2*half,h,0,0,strip.width,strip.height);
      results.push({label,s,cx,top,bottom,jpg:strip.toBuffer('image/jpeg',78),ys:ys.map(y=>y+top),col});
    }
  }
}
module.exports=append;
