'use strict';
(function(J){
  const papers={rice:'#f8f2df',cream:'#ead7b4',white:'#fff',clear:null};
  // Same paper coordinates in the preview and in a transparent or solid export.
  function makeFibre(create){
    const c=create(610,610),g=c.getContext('2d'),data=g.createImageData(610,610);
    let n=117;
    function noise(){n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
    for(let i=0;i<data.data.length;i+=4){
      const s=noise()<.5?0:255;
      data.data[i]=data.data[i+1]=data.data[i+2]=s;
      data.data[i+3]=Math.round(noise()*5.2);
    }
    g.putImageData(data,0,0);
    for(let i=0;i<1900;i++){
      const x=noise()*610,y=noise()*610,l=1+noise()**3*20,angle=noise()*6.28;
      g.beginPath();g.moveTo(x,y);g.lineWidth=noise()*.6+.3;
      g.strokeStyle=noise()>.5?'rgba(130,86,44,.092)':'rgba(255,255,249,.31)';
      const dx=Math.cos(angle)*l,dy=Math.sin(angle)*l;
      g.quadraticCurveTo(x+dx/2+noise()*1.5,y+dy/2-1,x+dx,y+dy);g.stroke();
    }
    return c;
  }
  function renderer({create,load,Path=globalThis.Path2D}){
    const cache=new Map(),tracings=new Map();
    let fibre;
    // A binary dictionary scan has a much harder edge than brushed ink.
    // Only tone the outermost pixels of those supplements. Never process
    // manuscript pixels here or touch the interior of a stroke.
    function soften(im,g,level){
      if(!level||g.real)return im;
      const {w,h}=g,cv=create(w,h),ctx=cv.getContext('2d');
      ctx.drawImage(im,0,0);
      const original=ctx.getImageData(0,0,w,h),data=original.data,src=data.slice();
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const p=4*(y*w+x)+3;
        if(!src[p])continue;
        let count=0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&src[p+(dy*w+dx)*4])count++;
        }
        if(count>2&&count<9)data[p]=Math.round(src[p]*(1-level*.22*Math.min(1,(9-count)/3)));
      }
      ctx.putImageData(original,0,0);return cv;
    }
    function image(g,level=0){
      const key=g.id+'@'+level;
      if(!cache.has(key)){
        cache.set(key,Promise.resolve(load('data:image/png;base64,'+g.png))
          .then(im=>soften(im,g,level)).catch(err=>{cache.delete(key);throw err}));
        if(cache.size>260)cache.delete(cache.keys().next().value);
      }
      return cache.get(key);
    }
    // Always trace unmodified alpha. Reusing the display image after edge
    // toning would give the same glyph a different outline in another work.
    async function trace(g){
      const ink=g.book?.outlines?.[g.line+'/'+g.order];
      if(ink)return ink;
      const im=await image(g);
      // A user may select an entire high-resolution page as a single glyph.
      // Bound the temporary field, and return to the original coordinate grid.
      const k=Math.min(1,Math.sqrt(1500000/(g.w*g.h)));
      const w=Math.max(1,Math.round(k*g.w)),h=Math.max(1,Math.round(k*g.h));
      const cv=create(w,h),ctx=cv.getContext('2d');
      ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,w,h);
      const rgba=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
      for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3];
      return J.traceInk(alpha,w,h,g.w,g.h);
    }
    function outline(g){
      if(!tracings.has(g)){
        const task=trace(g).catch(e=>{tracings.delete(g);throw e});
        tracings.set(g,task);
        if(tracings.size>1600)tracings.delete(tracings.keys().next().value);
      }
      return tracings.get(g);
    }
    async function outlines(layout,stale){
      const all=layout.extra?layout.items.concat(layout.extra):layout.items;
      const paths=new Map(),glyphs=[...new Set(all.map(p=>p.g).filter(Boolean))];
      let frame=Date.now();
      // Decode ordinary glyphs together. Bound each batch by pixel count so
      // high-resolution personal scans do not occupy every decoder at once.
      for(let i=0;i<glyphs.length;){
        if(stale&&stale())return null;
        const batch=[];
        let pixels=0;
        while(i<glyphs.length&&batch.length<20&&pixels<550000){
          const g=glyphs[i++];
          pixels+=g.w*g.h;batch.push(g);
        }
        const inks=await Promise.all(batch.map(outline));
        batch.forEach((g,j)=>paths.set(g.id,inks[j]));
        if(i<glyphs.length&&Date.now()-frame>24){
          await new Promise(resolve=>setTimeout(resolve,0));
          frame=Date.now();
        }
      }
      return paths;
    }
    function paper(ctx,w,h,type){
      const base=J.paperColor?J.paperColor(type):papers[type];
      if(base==null)return;
      ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
      if(type==='white')return;
      const a=ctx.createLinearGradient(0,0,w,h);
      a.addColorStop(0,'rgba(141,105,50,.050)');a.addColorStop(.43,'rgba(255,255,251,.125)');
      a.addColorStop(.78,'rgba(215,192,141,.018)');a.addColorStop(1,'rgba(150,118,75,.055)');
      ctx.fillStyle=a;ctx.fillRect(0,0,w,h);
      if(!fibre)fibre=makeFibre(create);
      ctx.save();
      ctx.scale(.39,.39);
      ctx.fillStyle=ctx.createPattern(fibre,'repeat');
      ctx.fillRect(0,0,w/.39,h/.39);
      ctx.restore();
    }
    async function draw(layout,opts={}){
      const {w,h,items,axes}=layout;
      const scale=Math.min(opts.scale||2,12600/w,12600/h,Math.sqrt(36e6/w/h));
      const canvas=create(Math.ceil(w*scale),Math.ceil(h*scale));
      const ctx=canvas.getContext('2d');
      ctx.scale(canvas.width/w,canvas.height/h);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      const type=opts.paper||'rice',mount=layout.art;
      if(mount&&type!=='clear'){
        if(mount.mat){ctx.fillStyle=mount.d.mat;ctx.fill(new Path(mount.mat))}
        ctx.save();ctx.clip(new Path(mount.paper.join('')));
        paper(ctx,w,h,type);ctx.restore();
      }else paper(ctx,w,h,type);
      if(opts.guide){
        ctx.save();ctx.strokeStyle='#a13e336a';ctx.lineWidth=.8;ctx.setLineDash([3,4]);
        const lines=layout.guides||axes.map(x=>[x,16,x,h-16]);
        for(const [x,y,u,v] of lines){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()}
        ctx.restore();
      }
      const art=new Map();
      const letters=layout.extra?items.concat(layout.extra.filter(p=>p.layer==='sign')):items;
      let paths;
      if(!opts.paperOnly){
        if(opts.vector){
          paths=await outlines(layout);
          for(const [id,ink] of paths)art.set(id,{path:new Path(ink.d),opacity:ink.opacity});
        }else{
          for(const {g,lighten} of letters)if(g&&!art.has(g.id))art.set(g.id,image(g,lighten));
          await Promise.all(art.values());
        }
      }
      for(const p of letters){
        const {g,x,y,w:pw,h:ph}=p;
        if(g&&opts.paperOnly)continue;
        if(p.angle){
          ctx.save();ctx.translate(x+pw/2,y+ph/2);ctx.rotate(p.angle*Math.PI/180);ctx.translate(-x-pw/2,-y-ph/2);
        }
        if(g){
          ctx.globalAlpha=p.opacity??1;
          if(opts.vector){
            const ink=art.get(g.id);
            ctx.save();ctx.translate(x,y);ctx.scale(pw/g.w,ph/g.h);
            ctx.fillStyle='#24201b';ctx.globalAlpha*=ink.opacity;
            ctx.fill(ink.path,'evenodd');ctx.restore();
          }else ctx.drawImage(await art.get(g.id),x,y,pw,ph);
          ctx.globalAlpha=1;
        }
        else if(opts.proof){
          ctx.save();
          ctx.strokeStyle='#a74030';ctx.lineWidth=1;ctx.setLineDash([4,3]);
          ctx.strokeRect(x,y,pw,ph);ctx.fillStyle='#994437';
          ctx.font='16px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
          ctx.fillText('缺 '+p.t.ch,x+pw/2,y+ph/2,56);
          ctx.restore();
        }
        if(p.angle)ctx.restore();
      }
      if(!opts.paperOnly&&layout.seals?.length){
        if(!paths)paths=await outlines({items:layout.seals.flatMap(s=>s.letters)});
        for(const seal of layout.seals){
          const {x,y,w,h,color,angle}=seal;
          ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(angle*Math.PI/180);ctx.translate(-w/2,-h/2);
          ctx.fillStyle=color;ctx.fill(new Path(J.sealPath(seal,paths)),'evenodd');ctx.restore();
        }
      }
      return canvas;
    }
    return {draw,image,outline,outlines,clear(){cache.clear();tracings.clear()}};
  }
  function attribution(plan){
    const used=[...new Set(plan.tokens.filter(t=>t.g).map(t=>t.g.book))];
    const tag=plan.main?(plan.main.real?(plan.stats.peer||plan.stats.style?'主帖 ':'')+plan.main.artist+' · '+plan.main.script:plan.main.name+' · 仅风格标签'):'无匹配';
    return ['集字重排 · '+tag+(plan.stats.peer?' · 同体借入 '+plan.stats.peer+' 字':'')+
      (plan.supplement&&plan.stats.style?' · '+plan.supplement.name+'字库补入 '+plan.stats.style+' 字，未核定原帖':'')+'。已分字、去底、等比缩放、重排。',
      ...used.map(b=>[b.credit,b.scan,b.licence].filter(Boolean).join(' '))].join('\n');
  }
  function evidence(plan,layout){
    return {title:'集字出处',credit:attribution(plan)+(layout.art?J.layerCredit(layout):''),width:layout.w,height:layout.h,
      ...(layout.art?J.artInfo(layout):{}),
      main:plan.stats.primary||plan.stats.other||plan.stats.peer?plan.main.name:null,artist:plan.main?.artist||null,script:plan.main?.script||null,
      scope:plan.mode,collection:plan.mode==='collection'?plan.main.name:null,
      supplement:plan.supplement&&plan.stats.style?plan.supplement.name:null,
      counts:plan.stats,characters:layout.items.map(p=>{
        const {g,t}=p;
        const row={input:t.ch,kind:t.kind,sameAlbum:t.sameAlbum,number:t.index+1,column:p.column+1,placed:[p.x,p.y,p.w,p.h].map(n=>+n.toFixed(3)),linked:t.linked,opacity:+p.opacity.toFixed(3),edgeTone:p.lighten};
        if(p.angle)row.rotation=+p.angle.toFixed(6);
        if(!g)return {...row,source:'缺字'};
        return {...row,reference:g.id,artist:g.book.artist,script:g.book.script,source:g.book.name,
          ...g.book.personal?{origin:'用户导入',leaf:g.src[7].leaf,orientation:g.src[7].horizontal?'横排':'竖排'}:{},
          ...g.real?{character:g.ch,album:g.book.album,page:g.src[0],line:g.src[1],order:g.order,strip:g.src[5],box:[g.x,g.y,g.w,g.h]}:
            {index:g.ch,reading:g.form===g.ch?undefined:g.form,collection:g.book.label,file:g.line,notice:'仅风格标签，未核定原帖'}};
      })};
  }
  // A UTF-8 iTXt chunk travels with the PNG, without putting a caption on the paper.
  function creditPNG(bytes,credit){
    const type=new TextEncoder().encode('iTXtSource\0\0\0\0\0'+credit);
    let crc=-1;
    for(const x of type){
      crc^=x;
      for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
    }
    const chunk=new Uint8Array(type.length+8),view=new DataView(chunk.buffer);
    view.setUint32(0,type.length-4);chunk.set(type,4);view.setUint32(type.length+4,(~crc)>>>0);
    if(bytes.length<45||String.fromCharCode(...bytes.slice(-8,-4))!=='IEND')throw Error('PNG 文件不完整');
    const out=new Uint8Array(bytes.length+chunk.length),idx=bytes.length-12;
    out.set(bytes.slice(0,idx));out.set(chunk,idx);out.set(bytes.slice(idx),idx+chunk.length);
    return out;
  }
  Object.assign(J,{renderer,evidence,attribution,creditPNG});
})(globalThis.Jizi);
