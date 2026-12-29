'use strict';
(function(J){
  // Stable descriptors belong to the glyph object, never to a reusable ID.
  // Inspecting a sample must not reroll the automatic selection on the page.
  const basic=new WeakMap(),measured=new WeakMap();
  const unit=x=>Math.max(0,Math.min(1,x));
  const tilt=x=>Math.max(-1,Math.min(1,x));
  function shape(g){
    let p=basic.get(g);
    if(p)return p;
    const {w,h,m}=g,span=Math.max(w,h);
    // Nine pairs give the first and last ink in each vertical strip.
    // Space inside the envelope is distinct from air around the character.
    let area=0;
    for(let i=5;i<23;i+=2)area+=Math.max(0,m[i+1]-m[i])/900;
    // In a flat cross stroke the upper and lower bands can be opposite
    // ends of the same horizontal. Reduce directional confidence there.
    const trust=unit((h/w-.12)/.55),offset=trust*w/(100*span);
    const lean=trust*tilt((m[3]-m[2])*w/(100*h));
    p={top:(m[2]-m[0])*offset,bottom:(m[3]-m[0])*offset,
      enter:lean,leave:lean,lean,trust,open:unit(area-m[4]/100),x:m[0]/100,y:m[1]/100};
    basic.set(g,p);
    return p;
  }
  // Project the two ink edges a short way into the gap. These are visual
  // tendencies, not a reconstruction of stroke order or pen motion.
  function seam(a,b){
    const projection=(a.leave+b.enter)*.075;
    return unit(1.6*Math.abs(b.top-a.bottom-projection)+.16*Math.abs(a.leave-b.enter));
  }
  function structure(a,b){
    const balance=Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    return unit(.48*Math.abs(a.lean-b.lean)+.82*Math.abs(a.open-b.open)+.52*balance);
  }
  function score(a,b){
    if(!a?.real||!b?.real||a.book.script!==b.book.script||J.follows(a,b))return 0;
    const x=shape(a),y=shape(b);
    return 1-2.5*(.58*seam(x,y)+.42*structure(x,y));
  }
  // The source PNG stores ink strength in alpha. Compare the interiors of
  // strokes to avoid classifying antialiased edges as light ink. Short gaps
  // bounded by ink in a scanline approximate dry streaks, not paper margins.
  function measure(g,rgba,w,h){
    if(!g?.m||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>1500000)return null;
    if(!ArrayBuffer.isView(rgba)||rgba.BYTES_PER_ELEMENT!==1||rgba.length!==4*w*h)return null;
    const span=Math.max(w,h),slit=Math.max(1,Math.round(span*.018));
    const last=new Int32Array(w).fill(-h-2),mass=[0,0,0,0],moments=[0,0,0,0];
    let total=0,count=0,segments=0,core=0,tone=0,gaps=0,xx=0,yy=0,xy=0,y2=0;
    for(let y=0;y<h;y++){
      const band=Math.floor(4*(y+.5)/h);
      let previous=-w-2;
      for(let x=0;x<w;x++){
        const i=4*(y*w+x)+3,v=rgba[i];
        if(v<40)continue;
        total+=v;count++;xx+=x*v;yy+=y*v;xy+=x*y*v;y2+=y*y*v;
        mass[band]+=v;moments[band]+=x*v;
        if(x>0&&x+1<w&&y>0&&y+1<h&&rgba[i-4]>=40&&rgba[i+4]>=40&&rgba[i-4*w]>=40&&rgba[i+4*w]>=40){
          core++;tone+=v;
        }
        const dx=x-previous-1,dy=y-last[x]-1;
        // Count a fissure only if both sides have ink support. This
        // avoids turning an isolated speck by a stroke into a dry streak.
        if(dx>0){
          segments++;
          if(dx<=slit&&previous>0&&x+1<w&&rgba[i-(dx+2)*4]>=40&&rgba[i+4]>=40)gaps+=dx;
        }
        if(dy>0){
          segments++;
          if(dy<=slit&&last[x]>0&&y+1<h&&rgba[i-(dy+2)*w*4]>=40&&rgba[i+w*4]>=40)gaps+=dy;
        }
        previous=x;last[x]=y;
      }
    }
    if(!count)return null;
    const cx=xx/total,cy=yy/total,p=shape(g);
    const at=i=>mass[i]?moments[i]/mass[i]:cx;
    // Compare local tangents in the top and bottom quarters separately
    // from the inclination of the entire ink distribution.
    const profile={...p,
      top:mass[0]?p.trust*(at(0)-cx)/span:p.top,
      bottom:mass[3]?p.trust*(at(3)-cx)/span:p.bottom,
      enter:mass[0]&&mass[1]?p.trust*tilt((at(1)-at(0))*4/h):p.enter,
      leave:mass[2]&&mass[3]?p.trust*tilt((at(3)-at(2))*4/h):p.leave,
      lean:p.trust*tilt((xy/total-cx*cy)/(y2/total-cy*cy+.012*span*span)),
      // Area divided by the number of horizontal and vertical ink runs
      // gives a scale-independent estimate of average stroke thickness.
      width:count/(segments*span),tone:(core?tone/core:total/count)/255,dry:unit(gaps/count)};
    measured.set(g,Object.freeze(profile));
    return profile;
  }
  function context(plan,index){
    const token=Number.isInteger(index)?plan?.tokens?.[index]:null;
    const col=token&&plan.columns.find(c=>c.includes(token));
    if(!col)return {before:null,token:null,after:null};
    const i=col.indexOf(token),before=col[i-1],after=col[i+1];
    return {before:token.gap?null:before||null,token,after:after?.gap?null:after||null};
  }
  function candidates(plan,token,options){
    const main=plan?.main;
    if(!main||!token?.allowed)return [];
    const denied=new Set(token.alternatives?.map(g=>g.id));
    if(options.excludeCurrent&&token.g)denied.add(token.g.id);
    return token.allowed.filter(g=>{
      if(g.book.script!==main.script||denied.has(g.id)||J.unusual?.(token,g,token.allowed))return false;
      if(options.excludeCurrent&&token.g?.png&&g.png===token.g.png)return false;
      if(g.book===main)return true;
      if(plan.mode==='strict'||plan.mode==='collection'||main.isolated)return false;
      if(plan.mode==='works')return J.compatible(main,g.book);
      return J.sameScript(main,g.book)||g.book===plan.supplement;
    });
  }
  // Compare only with immediate neighbours in this column. No connection
  // is inferred across a gap, a missing character, or a column boundary.
  function fit(g,above,below){
    let cost=0,n=0,seams=0,body=0;
    let samples=0,widthDiff=0,toneDiff=0,dryDiff=0;
    for(const [side,neighbour] of [above,below].entries()){
      if(!neighbour)continue;
      n++;
      const full=measured.has(g)&&measured.has(neighbour);
      const x=full?measured.get(g):shape(g),y=full?measured.get(neighbour):shape(neighbour);
      const joint=side===0?seam(y,x):seam(x,y);
      const form=structure(x,y);
      seams+=joint;body+=form;
      if(!full){cost+=.55*joint+.45*form;continue}
      const thickness=unit(Math.abs(Math.log(x.width/y.width)));
      const shade=unit(Math.abs(x.tone-y.tone)*3);
      const streak=unit(Math.abs(x.dry-y.dry)*8);
      cost+=.33*joint+.25*form+.22*thickness+.12*shade+.08*streak;
      widthDiff+=thickness;toneDiff+=shade;dryDiff+=streak;samples++;
    }
    let reason='';
    if(n){
      if(seams/n<.17&&shape(g).trust>.5)reason='字势相接';
      else if(samples===n&&measured.get(g).dry>.025&&dryDiff/n<.1)reason='飞白相近';
      else if(samples===n&&widthDiff/n<.14)reason='粗细相近';
      else if(body/n<.18)reason='疏密相近';
      else if(samples===n&&toneDiff/n<.12&&dryDiff/n<.14)reason='墨色相近';
    }
    return {value:n?1-cost/n:.5,reason};
  }
  function rank(plan,index,options={}){
    const {before,token,after}=context(plan,index);
    const pool=candidates(plan,token,options);
    const limit=Math.floor(J.clamp(options.limit??5,0,5));
    if(!pool.length||!limit)return [];
    const {main}=plan,above=before?.g,below=after?.g;
    const favorites=new Set(options.favorites);
    const used=new Set(plan.tokens.filter(t=>t!==token&&t.g).map(t=>t.g.id));
    const ranked=pool.map(g=>{
      const up=J.follows(above,g),down=J.follows(g,below);
      const same=J.compatible(main,g.book);
      const album=same&&main.album&&main.album===g.book.album;
      const level=!g.real?0:g.book===main?4:album?3:same?2:1;
      const favorite=favorites.has(g.id);
      const match=fit(g,above,below);
      // Ordered tiers protect source runs even when an unrelated glyph
      // is a closer geometric fit. Favourites still obey the active scope.
      const source=['字库','同体','同书家','同册','本帖'][level];
      const reason=up&&down?'前后同原行':up?'承接上字原行':down?'接下字原行':
        favorite?'已收藏 · '+source:source+(match.reason?' · '+match.reason:'');
      const neighbour=g.book===above?.book||g.book===below?.book;
      const value=150*(Number(up)+Number(down))+(favorite?60:0)+level*12+match.value*8+
        (g.form===token.prefer ? .4:0)+(neighbour ? .5:0)-(used.has(g.id)?1:0);
      return {g,score:value,reason};
    });
    ranked.sort((a,b)=>b.score-a.score);
    const result=[];
    for(const item of ranked){
      if(result.some(({g})=>g.id===item.g.id||g.png&&g.png===item.g.png))continue;
      result.push(item);
      if(result.length===limit)break;
    }
    return result;
  }
  function createCanvas(w,h){
    const cv=document.createElement('canvas');
    cv.width=w;cv.height=h;return cv;
  }
  // Only inspect original, untoned data for a character the user opened.
  // One small scratch surface and weak numerical records suffice for a page.
  async function sample(plan,index,renderer,create=createCanvas,stale=()=>false,options={}){
    if(stale())return null;
    const {before,token,after}=context(plan,index);
    const pool=candidates(plan,token,options);
    if(!pool.length||options.limit===0)return [];
    if((!before?.g&&!after?.g)||!renderer?.image)return rank(plan,index,options);
    const queue=[...new Set([before?.g,after?.g,...pool])].filter(g=>g&&!measured.has(g));
    const side=128;
    let ctx,tick=Date.now();
    async function read(g){
      try{
        const img=await renderer.image(g);
        if(stale())return;
        const k=Math.min(1,side/Math.max(g.w,g.h));
        const w=Math.max(1,Math.round(g.w*k)),h=Math.max(1,Math.round(g.h*k));
        if(!ctx){
          ctx=create(side,side).getContext('2d',{willReadFrequently:true});
          ctx.imageSmoothingQuality='high';
        }
        ctx.clearRect(0,0,side,side);ctx.drawImage(img,0,0,w,h);
        measure(g,ctx.getImageData(0,0,w,h).data,w,h);
      }catch{
        // A decode or canvas read failure leaves the static profile valid.
      }
    }
    for(let i=0;i<queue.length;){
      if(stale())return null;
      const batch=[];
      for(let pixels=0;i<queue.length&&pixels<400000&&batch.length<8;){
        const g=queue[i++];pixels+=g.w*g.h;batch.push(read(g));
      }
      await Promise.all(batch);
      if(i<queue.length&&Date.now()-tick>16){
        await new Promise(resolve=>setTimeout(resolve,0));tick=Date.now();
      }
    }
    return stale()?null:rank(plan,index,options);
  }
  J.matching={score,measure,context,rank,sample};
})(globalThis.Jizi);
