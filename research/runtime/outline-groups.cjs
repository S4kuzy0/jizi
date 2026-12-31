'use strict';
// Pure outline grouping extracted from validated production guard. No native lock admission API.
const must=(q,msg)=>{if(!q)throw Error('Protected source outline: '+msg)};
function groups(a,w,h,gray=false){
 const o=Array.from({length:gray?16:2},()=>[]);let prev=new Map(); const stride=w+1, numeric=Number.isSafeInteger((gray?16:2)*stride*stride);
 for(let y=0;y<=h;y++){
  const cur=new Map();
  if(y<h)for(let x=0;x<w;){const l=x,v=gray?a[y*w+x]/17:+(a[y*w+x]>=128);x++;
   must(Number.isInteger(v)&&v>=0&&v<o.length,'unsupported alpha level');
   while(x<w&&(gray?a[y*w+x]/17:+(a[y*w+x]>=128))===v)x++;
   if(!v)continue;const k=numeric?(v*stride+l)*stride+x:[l,x,v].join(',');cur.set(k,prev.get(k)||[l,x,v,y])}
  for(const [key,[l,r,v,t]] of prev)if(!cur.has(key))o[v].push('M'+l+' '+t+'L'+r+' '+t+'L'+r+' '+y+'L'+l+' '+y+'Q'+l+' '+((t+y)/2)+' '+l+' '+t+'Z');
  prev=cur;
 }return o.map(x=>x.join(''));
}
function construct(a,w,h){
 let count=0,sum=0;must(a.length===w*h,'mask size');
 for(const p of a){must(p%17===0,'non-indexed alpha');if(p>=128){count++;sum+=p}}
 must(count,'zero strong core; preserve as evidence only');return {d:groups(a,w,h)[1],opacity:+(sum/(count*255)).toFixed(4)};
}
module.exports={groups,construct};
