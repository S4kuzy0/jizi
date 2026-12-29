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
    const w=g?g.w*k:74,h=g?g.h*k:74;
    return {t,g,k,w,h,adjust,opacity,lighten,moveX:bound(edit.x,-36,36),moveY:bound(edit.y,-36,36)};
  }
  // Compare natural sizes, before the user scales a glyph. When completing a
  // manuscript, dictionary fillers must not change the manuscript's reference.
  const inkArea=p=>p.w*p.h*p.g.m[4]/100*p.opacity;
  const hasBody=p=>p.g&&Math.min(p.w,p.h)>=Math.max(p.w,p.h)*.45;
  function guide(line,source){
    const refs=line.filter(p=>hasBody(p)&&(!source.real||p.g.real));
    if(!refs.length)return null;
    const median=measure=>refs.map(measure).sort((a,b)=>a-b)[Math.floor(refs.length/2)];
    return {count:refs.length,width:median(p=>p.w),span:median(p=>Math.max(p.w,p.h)),
      ink:Math.sqrt(median(inkArea)*source.mass)};
  }
  function bodyHeight(p){
    // Each of the nine strips in the ink profile gives the first and last
    // ink as percentages. Discard tips confined to just one or two strips.
    const top=[],bottom=[],m=p.g.m;
    for(let i=0;i<9;i++){
      top.push(m[5+2*i]);bottom.push(m[6+2*i]);
    }
    const start=top.sort((a,b)=>a-b)[2],end=bottom.sort((a,b)=>b-a)[2];
    return p.h*Math.max(0,end-start)/100;
  }
  function fitBody(p,ref){
    if(!ref||!hasBody(p))return;
    const ink=ref.ink/inkArea(p),width=ref.width/p.w;
    if(ink<=1||width<=1)return;
    // An isolated glyph must be both small and light. Allow natural variation
    // near the median. Limit the full height even when the body has a long tail.
    const room=Math.min(width,ref.span/Math.max(1,bodyHeight(p)));
    // Room is linear. Convert the area ratio to a length before taking
    // their geometric mean. The caps preserve headroom for natural variation.
    const factor=Math.min(.95*room,.95*ink,Math.sqrt(room*Math.sqrt(ink)),
      1.45*ref.span/p.h,1.35);
    if(factor>1.07){
      p.k*=factor;p.w*=factor;p.h*=factor;
    }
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
  function white(a,b,spacing){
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
    if(spacing)return clamp(spacing.gap+density-thin*3-.32*closest,9,27);
    return clamp(20+density+thin*9-.52*closest,9,34);
  }
  function columnLayout(col,tracking,ref,spacing,change=0){
    const runs=[];
    for(const p of col){
      if(!p.t.linked||!runs.length)runs.push([]);
      runs.at(-1).push(p);
    }
    for(const run of runs){
      if(run.length===1){
        const p=run[0];
        fitBody(p,ref);
        if(p.expression){
          p.k*=p.expression;p.w*=p.expression;p.h*=p.expression;
        }
      }
      for(const p of run){p.w*=p.adjust;p.h*=p.adjust}
    }
    const placed=[];let prev,base=0;
    for(const run of runs){
      const height=runGeometry(run,tracking);
      if(prev){
        const gap=Math.max(4,white(prev,run[0],spacing)+tracking+(run[0].space||0)+run[0].t.gap*100);
        // Do not tighten a small gap further, even on the longest line.
        base+=Math.max(Math.min(8,gap),gap+change);
      }
      for(const p of run){
        if(run.length===1&&p.align!=null)p.x=-p.w/2+(p.x+p.w/2)*p.align;
        p.x+=p.moveX+(p.drift||0);p.y+=base+p.moveY;placed.push(p);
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
  // Equal-length lines share a loose baseline. Only the seams between
  // independent runs can absorb space. Leave pauses and manual edits alone.
  // Read the undisturbed line heights first. A size or position slider must
  // not recalculate the balance of the other lines or cancel its own edit.
  function balanceColumns(lines,tracking,spacing){
    for(let start=0,end;start<lines.length;start=end){
      const count=lines[start].col.length;
      end=start+1;
      while(end<lines.length&&lines[end].col.length===count)end++;
      if(count<3||end===start+1)continue;
      const group=lines.slice(start,end).filter(line=>!line.col.some(p=>p.t.gap));
      if(group.length<2)continue;
      let sum=0,fixed=0,anchors=0;
      for(const line of group){
        const natural=line.col.map(p=>({...p,adjust:1,moveX:0,moveY:0}));
        line.height=columnLayout(natural,tracking,line.ref,spacing).maxY;
        line.joins=natural.filter((p,i)=>i&&!p.t.linked).length;
        sum+=line.height;
        if(!line.joins){fixed+=line.height;anchors++}
      }
      // A complete manuscript line cannot share any adjustment. Use it
      // as the reference and distribute the change over the new joins.
      const target=anchors?fixed/anchors:sum/group.length;
      for(const line of group){
        if(line.joins)line.change=clamp((target-line.height)*.78/line.joins,-6,8);
      }
    }
  }
  function spacingFor(main){
    const {gap,pitch}=main?.spacing||{};
    // Blend the source rhythm with a neutral margin for mixed manuscripts.
    return {gap:gap==null?18:clamp(.7*gap+.3*18,13,23),
      gutter:pitch==null?124:clamp(.75*pitch+.25*134,112,146)};
  }
  // Move the axis of a complete run as one unit. Only individual, newly
  // joined characters take the scale and spacing variations.
  const manners={
    calm:{pitch:17,gap:6,align:.32,drift:0,pulse:0,scale:.11,tail:0},
    natural:{pitch:0,gap:0,align:1,drift:0,pulse:0,scale:0,tail:0},
    open:{pitch:23,gap:4,align:1.08,drift:6,pulse:4,scale:.073,tail:10},
    cursive:{pitch:6,gap:-2,align:1.12,drift:9,pulse:5,scale:.093,tail:13}
  };
  function express(col,style,c){
    let drift=0;
    for(let i=0;i<col.length;i++){
      const p=col[i];
      if(!p.t.linked){
        const g=p.g;
        const lean=g?clamp((g.m[3]-g.m[2])/40,-1,1):0;
        const phase=(i+1)*1.93+c*2.4+lean*.6;
        drift=style.drift*(.72*Math.sin(phase)-.28*lean);
        p.align=style.align;
        p.space=style.gap+style.pulse*Math.cos(phase*.79);
        if(g&&!col[i+1]?.t.linked&&style.scale){
          const span=Math.max(p.w,p.h);
          const rhythm=.7*Math.sin(phase*1.13)+.3*clamp((g.m[4]-28)/15,-1,1);
          p.expression=1+style.scale*(style===manners.calm?clamp((82-span)/48,-.85,.75):rhythm);
        }
      }
      p.drift=drift;
    }
  }
  function layout(plan,settings={},edits={}){
    const style=Object.hasOwn(manners,settings.manner)?manners[settings.manner]:manners.natural;
    const tracking=bound(Number(settings.tracking),-17,40);
    const spacing=settings.rhythm===false?null:spacingFor(plan.main);
    const natural=(spacing?.gutter||134)+style.pitch+bound(Number(settings.gutterOffset),-34,66);
    const gutter=Number(settings.gutter)?clamp(Number(settings.gutter),100,200):clamp(natural,90,215);
    const margin=clamp(Number(settings.margin)||73,35,140);
    const lines=plan.columns.map(col=>col.map((t,i)=>
      dimensions(t,edits,plan.main,t.linked||col[i+1]?.linked)));
    if(style!==manners.natural)lines.forEach((col,c)=>express(col,style,c));
    const source=plan.supplement&&!plan.tokens.some(t=>t.g?.real)?plan.supplement:plan.main;
    const sheet=lines.length>1?guide(lines.flat(),source):null;
    const measured=lines.map(col=>{
      const local=guide(col,source);
      const ref=local?.count>=3?local:sheet||local;
      return {col,ref};
    });
    if(spacing)balanceColumns(measured,tracking,spacing);
    const columns=measured.map(({col,ref,change},i)=>{
      const c=columnLayout(col,tracking,ref,spacing,(change||0)*(style.tail ? .63 : 1));
      c.indent=style.tail*(1-Math.cos(i*2.28))*.5;
      return c;
    });
    if(!columns.length)return {w:530,h:565,items:[],axes:[],columns:[]};
    let axis=0,left=0,maxHeight=0,prev;
    for(const c of columns){
      if(prev)axis-=Math.max(gutter,c.maxX-prev.minX+12);
      c.axis=axis;
      left=Math.min(left,axis+c.minX);
      maxHeight=Math.max(maxHeight,c.maxY-c.minY+c.indent);prev=c;
    }
    const width=columns[0].maxX-left;
    const w=Math.ceil(width+2*margin),h=Math.ceil(maxHeight+margin*2.05);
    const axes=[],items=[];
    for(const [i,col] of columns.entries()){
      const x=col.axis-left+margin;
      axes.push(x);
      const spare=maxHeight-(col.maxY-col.minY);
      const y=margin-col.minY+(settings.alignment==='center'?spare/2:col.indent);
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
      const u=x-p.x-p.w/2,v=y-p.y-p.h/2,r=(p.angle||0)*Math.PI/180;
      const localX=u*Math.cos(r)+v*Math.sin(r),localY=v*Math.cos(r)-u*Math.sin(r);
      const dx=Math.max(Math.abs(localX)-p.w/2,0);
      const dy=Math.max(Math.abs(localY)-p.h/2,0);
      const d=Math.hypot(dx,dy);
      if(d<=16&&(d<best||d===0&&best===0&&p.minGap<0&&belowEdge(p,localX+p.x+p.w/2,localY+p.y+p.h/2))){
        best=d;target=p.t.index;
      }
    }
    return target;
  }
  Object.assign(J,{layout,hit});
})(globalThis.Jizi);
