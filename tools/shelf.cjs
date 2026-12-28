'use strict';
// Each entry describes the actual column and attribution, including the leaf
// and manuscript. Marginal notes and seals are outside the selected regions.
const path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const works=require('./works.json');

function mask(ctx,x,y,w,h,cut,gain=3.2,sealLimit=96,rubbing=false){
  const src=ctx.getImageData(x,y,w,h).data,ink=new Uint8ClampedArray(w*h);
  for(let i=0;i<ink.length;i++){
    const r=src[i*4],g=src[i*4+1];
    if(r>sealLimit&&r-g>39)continue;
    ink[i]=(rubbing?Math.min(r,g)-cut:cut-Math.max(r,g))*gain;
  }
  return ink;
}
// A descending stroke can extend below the next character's first stroke.
// Follow the measured gap at each x, giving each source pixel to one side.
function boundary(points,x0,top,w,h){
  if(!points?.length||points.some(([x,y],i)=>y<=top||y>=top+h||i&&x<=points[i-1][0]))
    throw Error('bad curved boundary');
  let i=0;
  return Int32Array.from({length:w},(_,k)=>{
    const x=x0+k;
    while(i+1<points.length&&points[i+1][0]<=x)i++;
    const [a,b]=points[i];
    if(x<=a||!points[i+1])return b-top;
    const [c,d]=points[i+1];
    return Math.round(b+(x-a)*(d-b)/(c-a))-top;
  });
}
function piece(ink,w,h,ys,edges,j,crop){
  const high=edges[j],low=edges[j+1];
  if(!high&&!low)return crop(ink,w,h,ys[j],ys[j+1]);
  const a=high?Math.min(...high):ys[j],b=low?Math.max(...low):ys[j+1];
  const slice=ink.slice(a*w,b*w);
  for(let x=0;x<w;x++){
    const from=high?high[x]:a,to=low?low[x]:b;
    if(from>=to)throw Error('crossed boundaries');
    for(let y=a;y<from;y++)slice[(y-a)*w+x]=0;
    for(let y=to;y<b;y++)slice[(y-a)*w+x]=0;
  }
  const part=crop(slice,w,b-a,0,b-a);
  if(part)part.y+=a;
  return part;
}
async function extract(input,results,{seam,crop,cuts,minAt},selected=works){
  for(const work of selected)for(const leaf of work.pages){
    const {page,columns,size}=leaf;
    const img=await loadImage(path.join(input,work.key,(page-1)+'.jpg'));
    if(img.width!==size[0]||img.height!==size[1])throw Error('plate mismatch '+work.key);
    const ctx=createCanvas(img.width,img.height).getContext('2d');
    ctx.drawImage(img,0,0);
    for(const [i,c] of columns.entries()){
      const line=c.line??i+1,label=work.key+'-'+page+'-'+line,s=c.text;
      const [left,right,top,bottom]=c.box,cx=c.axis??Math.round((left+right)/2);
      const padding=c.seam?30:0,x0=left-padding,w=right-left+padding*2,h=bottom-top;
      if(x0<0||x0+w>img.width||top<0||bottom>img.height||cx<=left||cx>=right||h<=0||!s)throw Error('box '+label);
      const ink=mask(ctx,x0,top,w,h,c.cut??work.cut,work.gain,c.sealLimit,work.rubbing);
      for(const [x1,y1,x2,y2] of c.erase||[]){
        if(x2<=x0||x1>=x0+w)continue;
        for(let y=Math.max(top,y1);y<Math.min(bottom,y2);y++)
          ink.fill(0,(y-top)*w+Math.max(0,x1-x0),(y-top)*w+Math.min(w,x2-x0));
      }
      if(c.seam){
        const L=seam(ink,w,h,padding,padding),R=seam(ink,w,h,w-padding,w-padding);
        for(let y=0;y<h;y++){
          ink.fill(0,y*w,y*w+L[y]);ink.fill(0,y*w+R[y],(y+1)*w);
        }
      }
      const density=new Float32Array(h);
      for(let j=0;j<ink.length;j++)if(ink[j]>85)density[Math.floor(j/w)]++;
      const ys=c.bounds?[0,...c.bounds.map(y=>y-top),h]:cuts(density,s.length);
      for(const [at,y] of Object.entries(c.split||{}))ys[at]=minAt(density,y-top,7,9);
      if(ys.length!==s.length+1||ys.some((v,n)=>n&&ys[n-1]>=v))throw Error('cuts '+label);
      // Grid rules in the drum-script album touch the measured row boundaries.
      // Discard only the narrow band around those rules, before isolating ink.
      if(work.rulePadding)for(const y of ys){
        ink.fill(0,Math.max(0,y-work.rulePadding)*w,Math.min(h,y+work.rulePadding)*w);
      }
      const col=[],edges={};
      for(const [at,points] of Object.entries(c.curves||{})){
        if(+at<=0||+at>=s.length)throw Error('boundary '+label);
        edges[at]=boundary(points,x0,top,w,h);
      }
      for(let j=0;j<s.length;j++){
        if(s[j]==='·'||c.skip?.includes(j+1))continue;
        const part=piece(ink,w,h,ys,edges,j,crop),key=label+'-'+(j+1);
        if(!part)throw Error('empty '+key+' '+s[j]);
        if(edges[j])part.edge=c.curves[j];
        col.push({...part,x:part.x+x0,y:part.y+top,key,ch:s[j],book:work.key,page,line,order:j+1});
      }
      if(!col.length)throw Error('empty column '+label);
      const width=108,strip=createCanvas(width,Math.round(width*h/(right-left))),g=strip.getContext('2d');
      g.imageSmoothingQuality='high';
      g.drawImage(img,left,top,right-left,h,0,0,strip.width,strip.height);
      results.push({label,s,cx,top,bottom,jpg:strip.toBuffer('image/jpeg',80),ys:ys.map(y=>y+top),col});
    }
  }
}
module.exports=extract;
