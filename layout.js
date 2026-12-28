'use strict';
(function(J){
  const {clamp,scale}=J;
  const bound=(a,b,c)=>Number.isFinite(a)?clamp(a,b,c):0;
  function dimensions(t,edits,main,linked){
    const g=t.g,edit=edits[t.index]||{};
    let k=g?scale(g):1,opacity=1,lighten=0;
    if(g&&!linked){
      const side=Math.max(g.w,g.h)*k;
      const mass=g.w*g.h*k*k*g.m[4]/100;
      if(!g.real){
        const ratio=main.mass/mass;
        k*=clamp(ratio**.206,.79,1.035);
        lighten=clamp(Math.round((1-ratio)*5),0,3);
        opacity=clamp(.85+.15*ratio,.89,1);
      }else{
        // Moderate outliers without normalizing the character's proportions.
        k*=clamp((81/side)**.38,.93,1.19);
        if(g.book!==main){
          k*=clamp((main.mass/g.book.mass)**.16,.91,1.065);
          opacity=clamp((main.mass/g.book.mass)**.14,.915,1);
        }
      }
    }
    const adjust=clamp(Number(edit.size)||1,.58,1.65);
    const w=(g?g.w*k:74)*adjust,h=(g?g.h*k:74)*adjust;
    return {t,g,k,w,h,adjust,opacity,lighten,moveX:bound(edit.x,-36,36),moveY:bound(edit.y,-36,36)};
  }
  // A run has a single transform. With no edits each pair of source points
  // keeps precisely its original vector, including shifts off the column axis.
  const untouched=p=>p.adjust===1&&!p.moveX&&!p.moveY;
  function runGeometry(run,tracking){
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    let shift=0,previous;
    for(const p of run){
      const {g,k,w,h}=p;
      if(run.length>1){
        p.x=(g.x+g.w/2-g.src[2])*k-w/2;
        if(!previous)p.y=0;
        else {
          const gap=(g.y-previous.g.y-previous.g.h)*k;
          // Two original bounding boxes can overlap at a measured ink boundary.
          // A manual move/resize invalidates it. Never tighten past the source.
          if(g.edge&&gap<0&&untouched(previous)&&untouched(p))p.minGap=gap;
          p.y=previous.y+previous.h+Math.max(p.minGap||0,gap+tracking);
        }
      } else {
        // Horizontally center the body, retaining part of its original lean.
        const axis=g?.real&&!g.src[7]?.horizontal?(g.x+g.w/2-g.src[2])*k:0;
        const ink=g?(g.m[0]-50)/100*w:0;
        p.x=-w/2+clamp(axis*.36-ink*.68,-12,12);
        p.y=0;
      }
      left=Math.min(left,p.x);right=Math.max(right,p.x+w);
      top=Math.min(top,p.y);bottom=Math.max(bottom,p.y+h);
      previous=p;
    }
    if(run.length>1)shift=clamp(-(left+right)*.23,-6,6);
    for(const p of run){p.x+=shift;p.y-=top}
    return bottom-top;
  }
  // Estimate closest approach of the two silhouettes from their nine ink
  // profiles, with an optical correction for thin forms and for dense strokes.
  function white(a,b){
    if(!a.g||!b.g)return 20;
    const m=a.g.m,n=b.g.m;
    let closest=100;
    for(let i=0;i<9;i++)for(let j=0;j<9;j++){
      const x=a.x+(i+.5)*a.w/9,y=b.x+(j+.5)*b.w/9;
      if(Math.abs(x-y)>(a.w+b.w)/18+2)continue;
      const lower=m[6+i*2],upper=n[5+j*2];
      if(!lower||upper===100)continue;
      closest=Math.min(closest,(100-lower)*a.h/100+upper*b.h/100);
    }
    const density=clamp((m[4]+n[4]-54)*.062,-3,4);
    const thin=Math.max(0,1-Math.min(a.h,b.h)/58);
    return clamp(20+density+thin*9-.52*closest,9,34);
  }
  function columnLayout(col,tracking,edits,main){
    const runs=[];
    for(const [index,t] of col.entries()){
      if(!t.linked||!runs.length)runs.push([]);
      runs.at(-1).push(dimensions(t,edits,main,t.linked||col[index+1]?.linked));
    }
    const placed=[];let prev,base=0;
    for(const run of runs){
      const height=runGeometry(run,tracking);
      if(prev)base+=Math.max(4,white(prev,run[0])+tracking+run[0].t.gap*100);
      for(const p of run){
        p.x+=p.moveX;p.y+=base+p.moveY;placed.push(p);
      }
      prev=run.at(-1);base+=height;
    }
    let minX=0,maxX=0,minY=0,maxY=0;
    let above;
    for(const p of placed){
      if(above&&p.y<above.y+above.h+(p.minGap||0)-1e-7)p.y=above.y+above.h+2;
      above=p;
      minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x+p.w);
      minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y+p.h);
    }
    return {placed,minX,maxX,minY,maxY};
  }
  function layout(plan,settings={},edits={}){
    const tracking=bound(Number(settings.tracking),-17,40);
    const gutter=clamp(Number(settings.gutter)||134,100,200);
    const margin=clamp(Number(settings.margin)||73,35,140);
    const columns=plan.columns.map(col=>columnLayout(col,tracking,edits,plan.main));
    if(!columns.length)return {w:530,h:565,items:[],axes:[],columns:[]};
    let axis=0,left=0,maxHeight=0,prev;
    for(const c of columns){
      if(prev)axis-=Math.max(gutter,c.maxX-prev.minX+12);
      c.axis=axis;
      left=Math.min(left,axis+c.minX);
      maxHeight=Math.max(maxHeight,c.maxY-c.minY);prev=c;
    }
    const width=columns[0].maxX-left;
    const w=Math.ceil(width+2*margin),h=Math.ceil(maxHeight+margin*2.05);
    const axes=[],items=[];
    for(const [i,col] of columns.entries()){
      const x=col.axis-left+margin;
      axes.push(x);
      const spare=maxHeight-(col.maxY-col.minY);
      const y=margin-col.minY+(settings.alignment==='center'?spare/2:0);
      for(const p of col.placed)items.push({...p,x:x+p.x,y:y+p.y,column:i});
    }
    return {w,h,items,axes,columns};
  }
  function belowEdge(p,x,y){
    const points=p.g.edge,px=Math.floor(p.g.x+(x-p.x)/p.k),py=p.g.y+(y-p.y)/p.k;
    let i=0;
    while(i+1<points.length&&points[i+1][0]<=px)i++;
    const [a,b]=points[i];
    if(px<=a||!points[i+1])return py>=b;
    const [c,d]=points[i+1];
    return py>=Math.round(b+(px-a)*(d-b)/(c-a));
  }
  function hit(layout,x,y){
    let best=Infinity,target=-1;
    for(const p of layout.items){
      const dx=Math.max(Math.abs(x-p.x-p.w/2)-p.w/2,0);
      const dy=Math.max(Math.abs(y-p.y-p.h/2)-p.h/2,0);
      const d=Math.hypot(dx,dy);
      if(d<=16&&(d<best||d===0&&best===0&&p.minGap<0&&belowEdge(p,x,y))){
        best=d;target=p.t.index;
      }
    }
    return target;
  }
  Object.assign(J,{layout,hit});
})(globalThis.Jizi);
