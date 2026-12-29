'use strict';
(function(J){
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
  const han=/^\p{Script=Han}$/u;
  // One line of the transcription per original column, before composing new text.
  function lines(text,count=0){
    const rows=[];
    for(const line of text.split(/\r\n?|\n/)){
      const chars=Array.from(line,c=>'·□○?？'.includes(c)?'·':c).filter(c=>c==='·'||han.test(c));
      if(!chars.length)continue;
      const n=count>0?count:chars.length;
      for(let i=0;i<chars.length;i+=n)rows.push(chars.slice(i,i+n));
    }
    return rows;
  }
  // A solid strip spanning several characters is usually the mounting, or a
  // rule in a printed copy. Only remove it along a multi-character axis.
  function deRule(im,crop,axis){
    const [l,t,r,b]=crop,a=histogram(im,crop,axis),span=axis?b-t:r-l;
    if(span<24)return;
    for(let i=0;i<a.length;i++){
      if(a[i]<span*.966)continue;
      let start=i;
      while(start&&a[start-1]>=span*.49)start--;
      while(i+1<a.length&&a[i+1]>=span*.49)i++;
      if(i-start>=a.length*.34)continue;
      // Follow a slightly skewed edge to the first paper pixel on each
      // scanline. A hard rectangular cut would leave a thin triangular tail.
      const step=axis?1:im.w,pad=clamp(Math.ceil(span*.012),2,24);
      for(let j=0;j<span;j++){
        const origin=(axis?t+j:t)*im.w+(axis?l:l+j);
        let a0=start,a1=i;
        while(a0>0&&start-a0<pad&&im.pixels[origin+(a0-1)*step]>12)a0--;
        while(a1+1<a.length&&a1-i<pad&&im.pixels[origin+(a1+1)*step]>12)a1++;
        if(axis)im.pixels.fill(0,origin+a0,origin+a1+1);
        else for(let u=a0;u<=a1;u++)im.pixels[origin+u*step]=0;
      }
    }
  }
  function ruleAxes(page){
    if(page.mount===false||!page.text)return 0;
    const rows=lines(page.text,page.count),across=page.direction==='rows';
    return (rows.length>1?(across?1:2):0)|(rows.some(r=>r.length>1)?(across?2:1):0);
  }
  function inkMap(data,w,h,options={}){
    const {tone='auto',level=0,seals=true}=options;
    const crop=rectValid(options.crop,w,h)?options.crop:[0,0,w,h];
    const [left,top,right,bottom]=crop;
    const pixels=new Uint8Array(w*h),hist=new Uint32Array(256);
    let N=0;
    for(let i=0;i<pixels.length;i++){
      const j=4*i,r=data[j],g=data[j+1],b=data[j+2],a=data[j+3];
      // Transparent areas should never become ink, even in reverse mode.
      if(a<24||seals&&r>88&&r-g>39&&r-b>28){pixels[i]=255;continue}
      const val=(r*77+g*150+b*29)>>8;
      pixels[i]=val;
      if(i>=top*w&&i<bottom*w&&i%w>=left&&i%w<right){hist[val]++;N++}
    }
    const percentile=f=>{
      let rem=N*f;
      for(let i=0;i<256;i++){rem-=hist[i];if(rem<=0)return i}
      return 255;
    };
    const mid=percentile(.5),hi=percentile(.993),lo=percentile(.007);
    const reverse=tone==='white'||tone==='auto'&&(N<(right-left)*(bottom-top)*.6?mid>159:mid<104&&hi-mid>mid-lo);
    let sum=0,n=0,m=0,score=-1,cut=128;
    for(let i=0;i<256;i++)sum+=hist[i]*i;
    for(let i=0;i<255;i++){
      n+=hist[i];m+=hist[i]*i;
      if(!n||n===N)continue;
      const diff=m/n-(sum-m)/(N-n),s=n*(N-n)*diff*diff;
      if(s>score){score=s;cut=i}
    }
    let threshold=reverse?255-cut:cut,base=reverse?255-lo:hi;
    if(hi-lo<18)threshold=128;
    else if(reverse?mid<cut:mid>cut){
      const paper=reverse?255-mid:mid;
      threshold=Math.min((threshold+paper)/2,paper-13);
    }
    // On paper with a vignette a dark edge is easily mistaken for a stroke.
    if(hi-lo>=18)threshold=Math.min(threshold,base-9);
    threshold=clamp(threshold+level,8,250);
    const gain=clamp(322/Math.max(25,threshold-(reverse?255-hi:lo)),2,7);
    for(let i=0;i<pixels.length;i++){
      const j=4*i,r=data[j];
      if(data[j+3]<24||seals&&r>88&&r-data[j+1]>39&&r-data[j+2]>28){pixels[i]=0;continue}
      const lum=reverse?255-pixels[i]:pixels[i];
      pixels[i]=Math.round(clamp((threshold-lum)*gain,0,255)*data[j+3]/255);
    }
    const im={pixels,w,h,reverse},axes=ruleAxes(options);
    if(axes&1)deRule(im,crop,true);
    if(axes&2)deRule(im,crop,false);
    return im;
  }
  const rectValid=(a,w,h)=>Array.isArray(a)&&a.length===4&&a.every(Number.isInteger)&&
    a[0]>=0&&a[1]>=0&&a[2]>a[0]&&a[3]>a[1]&&a[2]<=w&&a[3]<=h;
  function histogram(im,[l,t,r,b],axis){
    const v=new Float64Array(axis?r-l:b-t);
    for(let y=t;y<b;y++)for(let i=y*im.w+l,end=y*im.w+r;i<end;i++)
      if(im.pixels[i]>=65)v[axis?i-(y*im.w+l):y-t]++;
    return v;
  }
  // Prefer a gap with little ink on both sides. The regularity term stops a
  // wide white space inside a glyph from swallowing its neighbouring cell.
  function divide(im,rect,axis,count,even,trim){
    const base=rect[axis?0:1],end=rect[axis?2:3],size=end-base;
    if(size<count*3)throw Error('框选范围太小，请放大原图范围，或减少每行字数。');
    if(count===1)return [base,end];
    const a=even?null:histogram(im,rect,axis);
    let lo=0,hi=size,peak=0;
    if(a){
      for(const v of a)peak=Math.max(peak,v);
      if(trim&&peak>0){
        const edge=Math.max(1,peak*.022);
        while(lo+1<size&&a[lo]<edge)lo++;
        while(hi>lo&&a[hi-1]<edge)hi--;
        if(hi-lo<count*3){lo=0;hi=size}
      }
    }
    const pitch=(hi-lo)/count,bounds=[base];
    const radius=Math.max(1,Math.round(pitch*.028));
    for(let j=1;j<count;j++){
      const goal=lo+j*pitch;
      let best=Math.round(goal),cost=Infinity;
      if(!even&&peak){
        for(let i=Math.max(1,Math.ceil(goal-pitch*.43));i<=Math.min(size-1,goal+pitch*.43);i++){
          let s=0;
          for(let x=-radius;x<=radius;x++)s+=a[i+x]||0;
          const burden=(Math.max(a[i-1],a[i])*.64+s*.36/(2*radius+1))/peak;
          const rank=burden+1.32*((i-goal)/pitch)**2;
          if(rank<cost){best=i;cost=rank}
        }
      }
      bounds.push(clamp(base+best,bounds.at(-1)+2,end-2*(count-j)));
    }
    bounds.push(end);return bounds;
  }
  const rotating=d=>d==='rows';
  function segment(im,page,rows){
    const {crop,direction,even}=page;
    if(!rows.length)return [];
    if(!rectValid(crop,im.w,im.h))throw Error('图版范围无效，请重新框选正文。');
    const across=rotating(direction),idx=across?1:0;
    const breaks=divide(im,crop,!across,rows.length,even,true);
    return rows.map((chars,n)=>{
      const i=direction==='rtl'?rows.length-1-n:n;
      const box=crop.slice();box[idx]=breaks[i];box[idx+2]=breaks[i+1];
      const cuts=divide(im,box,across,chars.length,even,true);
      return chars.map((ch,k)=>{
        const area=box.slice();area[1-idx]=cuts[k];area[3-idx]=cuts[k+1];
        return area;
      });
    });
  }
  function regions(im,page,rows){
    const boxes=page.boxes;
    if(boxes&&boxes.length===rows.length&&rows.every((r,i)=>boxes[i]?.length===r.length&&boxes[i].every(b=>rectValid(b,im.w,im.h))))return boxes;
    return segment(im,page,rows);
  }
  // Remove isolated dust without straightening, squashing or re-drawing strokes.
  function glyph(im,rect){
    const [l,t,r,b]=rect,w=r-l,h=b-t;
    let x0=r,x1=l,y0=b,y1=t;
    const area=w*h;
    const threshold=clamp(area/10500,1,36);
    const seen=new Uint8Array(area),keep=new Uint8Array(area);
    const q=new Int32Array(area),src=im.pixels;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const first=y*w+x;
      if(seen[first]||src[(t+y)*im.w+l+x]<74)continue;
      let a=x,d=x,e=y,f=y,n=1,mass=0;
      q[0]=first;seen[first]=1;
      for(let i=0;i<n;i++){
        const at=q[i],u=at%w,v=(at-u)/w;
        a=Math.min(a,u);d=Math.max(d,u);e=Math.min(e,v);f=Math.max(f,v);
        mass+=src[(t+v)*im.w+l+u]/255;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const xx=u+dx,yy=v+dy,j=at+dy*w+dx;
          if(xx<0||xx>=w||yy<0||yy>=h||seen[j]||src[(t+yy)*im.w+l+xx]<25)continue;
          seen[j]=1;q[n++]=j;
        }
      }
      const tall=f-e+1,wide=d-a+1;
      // Fine straight frame rules on the edge are not part of the manuscript.
      const edgeLine=(a<2||d>w-3)&&tall>h*.83&&wide<w*.027||
        (e<2||f>h-3)&&wide>w*.83&&tall<h*.027;
      if(edgeLine||mass<threshold)continue;
      x0=Math.min(x0,l+a);x1=Math.max(x1,l+d);y0=Math.min(y0,t+e);y1=Math.max(y1,t+f);
      for(let i=0;i<n;i++)keep[q[i]]=1;
    }
    if(x1<x0||y1<y0)return null;
    const W=x1-x0+1,H=y1-y0+1,alpha=new Uint8ClampedArray(W*H);
    for(let v=0;v<H;v++)for(let u=0;u<W;u++)if(keep[(y0+v-t)*w+x0+u-l])
      alpha[v*W+u]=src[(y0+v)*im.w+x0+u];
    return {alpha,w:W,h:H,x:x0,y:y0};
  }
  function metrics({buf,w,h}){
    let m=0,xm=0,ym=0,t=0,tx=0,b=0,bx=0;
    const edge=Array.from({length:9},()=>[1,0]);
    for(let i=0;i<buf.length;i++){
      if(buf[i]<40)continue;
      const f=buf[i]/255,x=(i%w+.5)/w,y=(Math.floor(i/w)+.5)/h;
      m+=f;xm+=x*f;ym+=y*f;
      if(y<.22){t+=f;tx+=x*f}
      if(y>.78){b+=f;bx+=x*f}
      const p=edge[Math.floor(x*edge.length)];p[0]=Math.min(p[0],y);p[1]=Math.max(p[1],y);
    }
    if(m<5)throw Error('这处笔画太少，请校对分字框或调整墨色。');
    const hundredth=x=>Math.round(100*x);
    return [xm/m,ym/m,t?tx/t:xm/m,b?bx/b:xm/m,m/(w*h),...edge.flat()].map(hundredth);
  }
  J.scan={lines,inkMap,ruleAxes,segment,regions,glyph,metrics,rectValid,median,han};
})(globalThis.Jizi??={});
