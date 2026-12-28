'use strict';
// Rebuild the manuscript indexes from unscaled source plates.
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const input=process.argv[2], output=process.argv[3];
const lines=fs.readFileSync(path.join(__dirname,'lines.txt'),'utf8').trim().split(/\r?\n/);
const tuning=require('./review.json');
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));

function minAt(a,pos,delta,penalty=4){
  let cost=Infinity,best;
  for(let i=Math.max(0,Math.round(pos-delta));i<=Math.min(a.length-1,pos+delta);i++){
    const v=a[i]+penalty*((i-pos)/delta)**2;
    if(v<cost){best=i;cost=v}
  }
  return best;
}
// A photograph of the brown silk varies in both illumination and chroma.
function silk(rgba,w,h,bias,faint=false){
  const shades=new Float32Array(w*h),table=new Float64Array((w+1)*(h+1)),out=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++){
    let s=0;
    for(let x=0;x<w;x++){
      const i=y*w+x;
      shades[i]=rgba[i*4]*1.48-rgba[i*4+1]*.48;
      s+=shades[i];table[(y+1)*(w+1)+x+1]=table[y*(w+1)+x+1]+s;
    }
  }
  function mean(x,y,r){
    const a=Math.max(x-r,0),b=Math.min(x+r+1,w),t=Math.max(y-r,0),u=Math.min(y+r+1,h);
    return (table[u*(w+1)+b]+table[t*(w+1)+a]-table[u*(w+1)+a]-table[t*(w+1)+b])/((b-a)*(u-t));
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;
    const value=faint?mean(x,y,2)*.53+mean(x,y,1)*.39+shades[i]*.08:mean(x,y,1)*.76+shades[i]*.24;
    const d=mean(x,y,32)*.84+148*.16-value;
    out[i]=(d-bias)*(faint?20:11);
  }
  return out;
}
function cuts(d,n){
  let a=d.findIndex(t=>t>5),b=d.findLastIndex(t=>t>5)+1;
  let step=(b-a)/n, choices=[];
  for(let i=a+step*.32;i<b-step*.32;i++){
    const y=Math.round(i),near=(d[y-1]+d[y]+d[y+1])/3;
    if(near<step*.55 && !(y%2))choices.push([y,near*.42+(d[y-5]+d[y+5])*.018]);
  }
  let states=new Map([[a,{loss:0,ys:[0]}]]);
  for(let j=1;j<=n;j++){
    const next=new Map();
    for(const [y,cost] of j===n?[[b,0]]:choices){
      if(Math.abs((y-a)/step-j)>1.5) continue;
      let best=Infinity,prev;
      for(const [p,s] of states){
        const h=(y-p)/step;
        if(h<.26||h>2.05)continue;
        const loss=s.loss+cost+(h-1)**2*7+((y-a)/step-j)**2*.32;
        if(loss<best){best=loss;prev=s}
      }
      if(prev)next.set(y,{loss:best,ys:[...prev.ys,y]});
    }
    states=next;
  }
  if(!states.has(b))throw Error('no cuts: '+[a,b,n]);
  let ys=states.get(b).ys;ys[n]=d.length;return ys;
}
function crop(mask,w,h,a,b){
  const seen=new Uint8Array(mask.length),pixels=[];
  let left=w,right=0,top=h,bottom=0;
  for(let k=a*w;k<b*w;k++){
    if(mask[k]<65||seen[k])continue;
    const part=[k];seen[k]=1;let x0=w,x1=0,y0=h,y1=0,mass=0;
    for(let j=0;j<part.length;j++){
      const p=part[j],x=p%w,y=Math.floor(p/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);mass+=mask[p]/255;
      for(let i=-1;i<=1;i++)for(let l=-1;l<=1;l++){
        const t=p+i*w+l;if(t>=a*w&&t<b*w&&x+l>=0&&x+l<w&&mask[t]>42&&!seen[t]){seen[t]=1;part.push(t)}
      }
    }
    if((x1<13||x0>w-14)&&y1-y0>6*(x1-x0+1))continue;
    if((x1-x0>w*.5 && (y1-y0)<8&& (y0-a<8||b-y1<8))||mass<20 || mass<120&& (x0<2||x1>w-3||y0<=a+1||y1>=b-2) ||
      ((x1<w*.13||x0>w*.87)&&mass<510))continue;
    left=Math.min(left,x0);right=Math.max(right,x1);top=Math.min(top,y0);bottom=Math.max(bottom,y1);
    for(const index of part)pixels.push(index);
  }
  if(!pixels.length)return;
  const W=right-left+1,H=bottom-top+1, buf=Buffer.alloc(W*H);
  for(const p of pixels)buf[(Math.floor(p/w)-top)*W+p%w-left]=mask[p];
  return {w:W,h:H,x:left,y:top,buf};
}
// The last horizontal rule in the folded album curves from one column to
// the next. Use the measured edge of each column, leaving the last strokes
// intact. The poet's silk handscroll has the same issue at the bottom.
const rules={
  q1:[1870,1872,1868,1872,1885,1888,1883,1887,1886],
  q2:[1875,1870,1871,1868,1871,1877,1885,1884,1883,1892],
  q3:[1898,1895,1882,1881,1879,1874,1876,1871,1872,1871],
  q4:[1889,1890,1887,1889,1887,1885,1886,1886,1888,1890],
  q5:[1888,1889,1887,1881,1879,1877,1876,1875,1875,1876],
  q6:[1887,1886,1886,1882,1881,1882,1881,1882,1883,1887],
  q7:[1883,1882,1884,1887,1890,1889,1889,1888,1887,1885],
  q8:[1877,1880,1881,1882,1885,1887,1886,1887,1887,1888],
  q9:[1894,1898,1893,1891,1890,1893,1892,1896,1899,1901],
  q10:[1908,1907,1907,1906,1904,1903,1898,1901,1899,1899],
  q11:[1916,1916,1915,1908,1905,1904,1902,1898,1902,1900],
  q12:[1897,1896,1894,1893,1894,1905,1902,1897],
  s5:[2000,2002,2001,2004,2006,2007,2006,2007,2007,2004,2002,2004,1993,1995],
  s6:[1997,2005,2006,2005,1995,1991,2004,1989,1989,2000,1994,1995],
  s7:[2000,2004,2007,2007,2005,2009,1993,1995,1995,2001,1995,1990],
  s8:[1996,2010,1993,1993,1993,1989]
};
// On the Shenlong scroll the column moves sideways as it descends.
// Find a low-ink boundary on each side. This moves the cutting path only,
// never the painted pixels. Positions stored in the index are plate pixels.
function seam(ink,w,h,from,to){
  const range=23,ns=range*2+1,dirs=new Int8Array(h*ns),path=new Int16Array(h);
  let prev=new Float32Array(ns),curr=new Float32Array(ns);
  const origin=y=>Math.round(from+(to-from)*y/h);
  for(let y=0;y<h;y++){
    const start=origin(y)-range;
    for(let j=0;j<ns;j++){
      const x=start+j,i=y*w+x;
      const local=(ink[i]*2+ink[i-1]+ink[i+1])/65+.0065*(j-range)**2;
      let best=prev[j],dir=0;
      for(const m of [-1,1])if(j+m>=0&&j+m<ns&&prev[j+m]+.45<best){
        best=prev[j+m]+.45;dir=m;
      }
      curr[j]=best+local;dirs[y*ns+j]=dir;
    }
    [prev,curr]=[curr,prev];
  }
  let p=prev.indexOf(Math.min(...prev));
  for(let y=h-1;y>=0;y--){path[y]=origin(y)+p-range;p+=dirs[y*ns+p]}
  return path;
}
const drift={
  w1:[[1076,1060],[1005,988],[926,897],[834,819],[762,745],[682,672],[606,594],[528,514],
    [454,440],[380,362],[303,289],[236,218],[162,150],[76,70]],
  w2:[[1095,1082],[1030,1020],[957,957],[883,880],[821,813],[750,752],[685,684],[614,612],
    [544,544],[474,470],[409,412],[345,347],[276,283],[211,215]]
};


const miArea={3:[240,1912],4:[240,1913],5:[227,1900],6:[219,1893],
  7:[212,1886],8:[202,1880],9:[209,1870]};
async function page(row,results){
  const [label,...words]=row.split(/\s+/),kind=label[0],id=+label.slice(1);
  const mi=kind==='m',wang=kind==='w',luo=kind==='l',shi=kind==='s',letter=kind==='t',z=kind==='z'||luo||letter||wang;
  const q=mi?1/.3:wang?1/.58:letter?1/.545:luo?1/.275:shi?3058/1020:z?3058/760:2020/758;
  const off=mi?0:wang?(id===2?20029:21880):luo?16795-id*5600:z||shi?0:493;
  const source=wang?'神龍蘭亭序全.JPG':luo?'趙孟頫洛神賦.jpg':path.join(mi?'shusu':letter?'letters':shi?'shi':z?'zhao':'qian',(id-1)+'.jpg');
  const img=await loadImage(path.join(input,source));
  if(wang?(img.width!==28549||img.height!==1300):letter?(img.width!==3072||img.height!==2279):luo?(img.width!==16795||img.height!==2550):(img.width!==3058||img.height!==2289))throw Error('plate size');
  const cropX=wang?off-240:luo?Math.max(off-215,0):0,width=wang?2490:luo?6030:3058;
  const g=createCanvas(width,img.height).getContext('2d');g.drawImage(img,-cropX,0);
  const centers=words.map(e=>Math.round(q*parseInt(e)+off));
  for(let c=0;c<centers.length;c++){
    const line=label+'-'+(c+1),s=words[c].replace(/^\d+/,''),cx=centers[c];
    const half=mi?96:wang?62:letter?43:luo?110:shi?95:z?131:94, review=tuning[line]||{};
    const start=review.top??(mi?miArea[id][0]:wang?0:letter?469:luo?29:shi?99:z?178:365),end=review.end??({z1:805,'z8-1':1590,'z8-2':1050,'z13-3':1530,'q1-1':848,'q12-8':950}[line]??(mi?miArea[id][1]:wang?1298:letter?1605:luo?2491:z?2055:rules[label][c]-8));
    const h=end-start;
    const x0=Math.max(cx-half-45,0),wid=Math.min(img.width-x0,cx+half+45-x0);
    const rgba=g.getImageData(x0-cropX,start,wid,h).data;
    const ink=z?new Uint8ClampedArray(wid*h):silk(rgba,wid,h,review.cut??(mi?17:shi?14:11.8),review.faint),vx=new Float32Array(wid);
    for(let i=0;i<ink.length;i++){
      const r=rgba[4*i],green=rgba[4*i+1];
      const v=z?Math.max(r,green):r*.78+green*.22;
      if(wang&&r-green>19&&r>66)continue;
      if(z&&r-green>30&&(green>84||r>132))continue;
      if(z)ink[i]=((wang?110:luo?150:161)-(green<86?Math.min(v,green+18):v))*3.15;
      if(ink[i]>75)vx[i%wid]++;
    }
    const mid=cx-x0;
    // Remove the book's vertical ruling and outer edges before finding gaps.
    let low=0,high=wid-1;
    if(!z){
      for(let x=0;x<wid;x++)if(vx[x]>h*.34){
        if(x<mid-45)low=x+4;
        if(x>mid+45)high=Math.min(high,x-4);
      }
    }
    const left=review.left??(wang?0:Math.max(low,minAt(vx,Math.max(0,mid-(centers[c+1]&&cx-centers[c+1]<half*2.3?(cx-centers[c+1])*.5:half)),letter?11:z?36:17,76)));
    const right=review.right??(wang?wid-1:Math.min(high,minAt(vx,Math.min(wid-1,mid+(centers[c-1]&&centers[c-1]-cx<half*2.3?(centers[c-1]-cx)*.5:half)),letter?11:z?36:17,76)));
    for(const [x1,y1,x2,y2] of review.erase||[]){
      for(let y=Math.max(0,y1-start);y<Math.min(y2-start,h);y++){
        ink.fill(0,y*wid+clamp(x1-x0,0,wid),y*wid+clamp(x2-x0,0,wid));
      }
    }
    if(wang&&drift[label]){
      const run=drift[label],pos=run[c];
      const edge=(at,side)=>pos.map((x,i)=>{
        const neighbor=run[at]?.[i];
        const mid=neighbor?(neighbor+x)/2:x+side*35;
        return clamp(mid*q+off-x0,25,wid-26);
      });
      const lo=seam(ink,wid,h,...edge(c+1,-1)),hi=seam(ink,wid,h,...edge(c-1,1));
      for(let y=0;y<h;y++){
        ink.fill(0,y*wid,y*wid+lo[y]);ink.fill(0,y*wid+hi[y],(y+1)*wid);
      }
    }
    const w=right-left+1,mask=new Uint8Array(w*h),vy=new Float32Array(h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const v=ink[y*wid+x+left];mask[y*w+x]=v;
      if(v>90)vy[y]++;
    }
    if(!z&&!mi)for(let y=0;y<h;y++){
      if(y<30&&vy[y]>.25*w){
        mask.fill(0,y*w,(y+1)*w);vy[y]=0;
      }
    }
    const ys=cuts(vy,s.length);
    for(const [at,v] of Object.entries(review.split||{}))ys[at]=minAt(vy,v-start,10,5);
    if(ys.some((v,i)=>i>0&&ys[i-1]>=v))throw Error('check '+line);
    let col=[];
    for(let j=0;j<s.length;j++){
      const glyph=crop(mask,w,h,ys[j],ys[j+1]),key=line+'-'+(j+1);
      if(!glyph)throw Error('empty '+key+' '+s[j]+' cuts '+ys.join(','));
      const {x,y,w:gw,h:gh,buf}=glyph;
      const glyphX=x+x0+left,glyphY=y+start;
      col.push({key,ch:s[j],book:mi?6:wang?5:letter?4:luo?3:shi?2:z?0:1,page:luo||wang?1:id,line:c+1,order:j+1,x:glyphX,y:glyphY,w:gw,h:gh,buf,skip:s[j]==='·'||(review.skip||[]).includes(j+1)});
    }
    // One small facsimile per line lets the reader confirm neighboring glyphs offline.
    const top=Math.max(start-24,0),bottom=Math.min(end+18,img.height);
    const ax=Math.max(0,x0+left+(wang?25:-6)),aw=Math.min(img.width-ax,w+(wang?-50:12));
    const strip=createCanvas(108,Math.round(108*(bottom-top)/aw)),ctx=strip.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,ax,top,aw,bottom-top,0,0,strip.width,strip.height);
    const jpg=strip.toBuffer('image/jpeg',78);
    results.push({label:line,s,cx,top,bottom,jpg,ys:ys.map(y=>y+start),col});
  }
}
async function main(){
 const results=[];
 for(const line of lines)if(/^[qzsltwm]/.test(line))await page(line,results);
 await require('./plates.cjs')(input,results,{seam,crop,cuts,minAt});
 await require('./shelf.cjs')(input,results,{seam,crop,cuts,minAt});
 fs.writeFileSync(path.join(output,'ink.bin'),require('node:v8').serialize(results));
 const rows=results.flatMap(r=>r.col.filter(g=>!g.skip));
 console.log(rows.length,new Set(rows.map(g=>g.ch)).size);
}
module.exports={seam,crop,cuts,minAt};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
