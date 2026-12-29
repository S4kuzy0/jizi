'use strict';
(function(J){
  const {clamp}=J;
  const formats={
    free:['随文',0,0],square:['斗方',68,68],strip:['条幅',34,100],
    scroll:['横卷',136,44],fan:['扇面',60,25],couplet:['对联',68,104]
  };
  const defaults={
    format:'free',width:0,height:0,frame:0,mat:'#b29a72',sign:'',signSize:42,
    lead:'',name:'',leisure:'',leadCut:'red',nameCut:'white',leisureCut:'red',
    sealSize:49,sealColor:'#ad3423',signScript:'same',signFill:false
  };
  const colors={rice:'#f8f2df',cream:'#ead7b4',white:'#ffffff',clear:null};
  const tone=(v,fallback)=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v:fallback;
  const num=x=>+x.toFixed(4);
  function design(options={}){
    const d={...defaults};
    for(const k of ['lead','name','leisure','sign']){
      d[k]=Array.from(String(options[k]||'')).slice(0,k==='sign'?24:4).join('');
      if(k!=='sign'&&['red','white'].includes(options[k+'Cut']))d[k+'Cut']=options[k+'Cut'];
    }
    if(typeof options.format==='string'&&Object.hasOwn(formats,options.format))d.format=options.format;
    for(const [k,min,max] of [['width',0,300],['height',0,300],['frame',0,14],['signSize',24,62],['sealSize',30,70]]){
      if(Number.isFinite(options[k]))d[k]=clamp(options[k],min,max);
    }
    for(const k of ['width','height'])if(d[k])d[k]=Math.max(3,d[k]);
    d.mat=tone(options.mat,d.mat);d.sealColor=tone(options.sealColor,d.sealColor);
    d.signScript=typeof options.signScript==='string'&&/^\p{Script=Han}{1,12}$/u.test(options.signScript)?options.signScript:'same';
    d.signFill=options.signFill===true;
    return d;
  }
  function description(d){
    const f=formats[d.format];
    return d.width||d.height?[d.width,d.height]:[f[1],f[2]];
  }
  const names={lead:'引首章',name:'姓名章',leisure:'闲章',sign:'落款'};
  function additions(lib,plan,cfg,d){
    const problems=[],layers=[],main=plan.main;
    function issue(k,p){
      const missing=p.tokens.filter(t=>!t.g);
      if(missing.length||!p.tokens.length){
        problems.push(names[k]+(missing.length?'缺「'+missing.map(t=>t.ch).join('')+'」':'需要汉字')+'，暂未排入');
        return true;
      }
      return false;
    }
    const note=d.sign.trim();
    if(note){
      const follow=d.signScript==='same';
      const p=J.examplePlan(lib,note,{mode:follow?cfg.mode:'script',script:follow?main?.script:d.signScript,
        book:follow?main?.key:'auto',breaks:'flow',limit:28,useStyles:d.signFill});
      if(!p.main)problems.push('落款没有相应书体，暂未排入');
      else if(!issue('sign',p))layers.push({key:'sign',plan:p});
    }
    for(const key of ['lead','name','leisure']){
      const text=d[key].trim();if(!text)continue;
      // The lettering for each seal must all be available in ONE script.
      // The first complete script wins. Sources are attached to each mark.
      let best;
      for(const script of new Set(['篆书','小篆','大篆','隶书',main?.script,'楷书','行书','小楷'].filter(Boolean))){
        const p=J.examplePlan(lib,text,{script,preferMi:false,useStyles:d.signFill,breaks:'flow',limit:4});
        if(!p.main)continue;
        if(!best||best.stats.missing>p.stats.missing)best=p;
        if(!best.stats.missing)break;
      }
      if(!best){problems.push(names[key]+'没有相应书体，暂未排入');continue}
      if(!issue(key,best))layers.push({key,plan:best,cut:d[key+'Cut']});
    }
    return {problems,layers};
  }
  const rad=Math.PI/180;
  function mark(p,x,y,scale,angle=0){
    const w=p.w*scale,h=p.h*scale;
    return {...p,w,h,k:p.k*scale,x:x-w/2,y:y-h/2,angle};
  }
  function accessory(layers,d,length,lead){
    const entries=layers.filter(l=>lead?l.key==='lead':l.key!=='lead');
    if(!entries.length)return null;
    let height=0,width=0;
    const items=[],seals=[];
    for(const {key,plan,cut} of entries){
      if(height)height+=11;
      if(key==='sign'){
        // A single column of inscription follows its own original runs.
        const letters=J.layout(plan,{margin:35});
        const k=d.signSize/100;
        const top=Math.min(...letters.items.map(p=>p.y));
        let bottom=0;
        for(const p of letters.items){
          const dx=(p.x+p.w/2-letters.axes[0])*k;
          const piece=mark(p,dx,height+(p.y+p.h/2-top)*k,k);
          items.push({...piece,layer:key});
          bottom=Math.max(bottom,piece.y+piece.h);
          width=Math.max(width,2*Math.abs(dx)+piece.w);
        }
        height=bottom;
      }else{
        let w=d.sealSize*(lead ? .77 : key==='leisure' ? .91 : 1),h=w;
        const n=plan.tokens.length;
        if(n===2){if(lead)h=w*1.72;else {w*=.8;h*=1.24}}
        if(n===3&&lead)h=w*1.48;
        seals.push({key,cut,color:d.sealColor,w,h,x:-w/2,y:height,angle:0,plan});
        height+=h;width=Math.max(width,w);
      }
    }
    const k=Math.min(1,length*.93/height),shift=lead?length*.055:Math.max(0,length-height*k-length*.035);
    const resize=p=>({...p,x:p.x*k,y:p.y*k+shift,w:p.w*k,h:p.h*k,k:(p.k||1)*k});
    return {items:items.map(resize),seals:seals.map(resize),width:width*k};
  }
  function stampLetters(seal){
    const {x,y,w,h,plan,key,angle}=seal;
    const cx=x+w/2,cy=y+h/2,cs=Math.cos(angle*rad),sn=Math.sin(angle*rad);
    const n=plan.tokens.length,side=Math.min(w,h),pad=side*.118;
    const result=[];
    for(const [i,t] of plan.tokens.entries()){
      const cols=n===1||n===2&&h>w?1:2;
      const inLeft=cols===2&&i>=Math.ceil(n/2);
      const rows=cols===1?n:inLeft?Math.floor(n/2):Math.ceil(n/2);
      const cellW=(w-pad*2)/cols,cellH=(h-pad*2)/rows;
      const u=(cols===1?0:(inLeft?-.5:.5)*cellW);
      const v=((inLeft?i-Math.ceil(n/2):i)+.5-rows/2)*cellH;
      const g=t.g,k=Math.min(cellW/g.w,cellH/g.h)*.94;
      const card=mark({g,t,w:g.w,h:g.h,k:1,opacity:1,lighten:0,column:0},
        cx+cs*u-sn*v,cy+sn*u+cs*v,k,angle);
      result.push({...card,layer:key,localX:w/2+u-card.w/2,localY:h/2+v-card.h/2});
    }
    return result;
  }
  const rect=(x,y,w,h)=>'M'+num(x)+' '+num(y)+'h'+num(w)+'v'+num(h)+'h-'+num(w)+'Z';
  function paperLayout(lib,plan,cfg={},edits={},options={}){
    const d=design(options),base=J.layout(plan,cfg,edits);
    if(!base.items.length)return base;
    const [cmW,cmH]=description(d);
    if(!cmW&&!cmH&&!d.frame&&!d.sign&&!d.lead&&!d.name&&!d.leisure&&d.format==='free')return base;
    const {layers,problems}=additions(lib,plan,cfg,d);
    const margin=clamp(+cfg.margin||73,35,140);
    const top=Math.min(...base.items.map(p=>p.y));
    const length=Math.max(84,Math.max(...base.items.map(p=>p.y+p.h))-top);
    const main=base.axes.map((axis,col)=>({col,axis,items:[],seals:[]}));
    for(const p of base.items){
      const column=main[p.column];
      column.items.push({...p,x:p.x-column.axis,y:p.y-top});
    }
    const lead=accessory(layers,d,length,true),tail=accessory(layers,d,length,false);
    const groups=[lead,...main,tail].filter(Boolean);
    for(const row of groups){
      const nodes=[...row.items,...row.seals];
      row.left=Math.min(...nodes.map(p=>p.x));
      row.right=Math.max(...nodes.map(p=>p.x+p.w));
      row.half=Math.max(-row.left,row.right);
    }
    const result={...base,items:[],extra:[],seals:[],axes:[],guides:[],
      art:{d,layers,problems,paper:[],mat:null,cm:null}};
    const {art}=result;
    const pair=d.format==='couplet'&&main.length===2;
    if(d.format==='couplet'&&(!pair||plan.columns[0].length!==plan.columns[1].length))
      problems.push('对联上下联字数不同，建议用换行分开两联');
    function place(row,axis,start,k,angle=0){
      const a=angle*rad,c=Math.cos(a),s=Math.sin(a);
      function transform(p){
        const u=k*(p.x+p.w/2),v=k*(p.y+p.h/2);
        return mark(p,axis+c*u-s*v,start+c*v+s*u,k,angle);
      }
      if(row.col!=null){
        result.axes.push(axis);
        result.guides.push([axis,start,axis-length*k*s,start+length*k*c]);
      }
      for(const p of row.items)(p.layer?result.extra:result.items).push(transform(p));
      for(const p of row.seals){
        const seal=transform(p);
        seal.letters=stampLetters(seal);
        result.seals.push(seal);
        result.extra.push(...seal.letters);
      }
    }
    function fit(w,h){
      // Scale only the sheet, never change a glyph's aspect ratio.
      const ratio=cmW&&cmH?cmW/cmH:w/h;
      result.w=Math.max(w,h*ratio);result.h=result.w/ratio;
      const edge=Math.min(result.w,result.h)*d.frame/100;
      const scale=Math.min((result.w-edge*2)/w,(result.h-edge*2)/h);
      const x=(result.w-w*scale)/2,y=(result.h-h*scale)/2;
      if(edge)art.mat=rect(0,0,result.w,result.h);
      if(cmW||cmH)art.cm=[cmW||cmH*ratio,cmH||cmW/ratio].map(num);
      return {scale,x,y,edge};
    }
    if(d.format==='fan'){
      // Each column fits a disjoint angular sector at the narrow inner
      // edge. Rotate it about the pivot without bending its strokes.
      const gap=clamp(13+(cfg.gutterOffset||0)*.5,5,56);
      const pad=margin*.69;
      let inner=Math.max(length*.69,120);
      const sector=row=>Math.atan((row.half+gap/2)/inner);
      const angleSum=()=>groups.reduce((sum,row)=>sum+sector(row),0);
      while(angleSum()>1.015)inner*=1.07;
      const theta=Math.max(.73,angleSum()+.045),radius=inner+2*pad+length;
      const span=2*radius*Math.sin(theta),rise=radius-inner*Math.cos(theta);
      const {x,y,scale}=fit(span,rise);
      const cx=x+span*scale/2,cy=y+radius*scale;
      const point=(r,ang)=>[num(cx+Math.sin(ang)*r*scale),num(cy-Math.cos(ang)*r*scale)].join(' ');
      const arc=(r,flag,ang)=>'A'+num(r*scale)+' '+num(r*scale)+' 0 0 '+flag+' '+point(r,ang);
      art.paper.push('M'+point(radius,-theta)+arc(radius,1,theta)+'L'+point(inner,theta)+arc(inner,0,-theta)+'Z');
      const slack=(theta-angleSum())*2/(groups.length+1);
      let edge=theta-slack;
      for(const row of groups){
        const angle=edge-sector(row);
        const reach=(radius-pad)*scale;
        place(row,cx+Math.sin(angle)*reach,cy-Math.cos(angle)*reach,scale,angle/rad);
        edge-=2*sector(row)+slack;
      }
    }else{
      function pack(rows){
        let left=0,previous;
        for(const row of rows){
          const original=previous?.col!=null&&row.col!=null;
          const gap=clamp(26+(cfg.gutterOffset||0)*.22,17,53);
          row.offset=original?previous.offset+row.axis-previous.axis:left-row.right-(previous?gap:0);
          left=row.offset+row.left;
          previous=row;
        }
        return {rows,width:-left};
      }
      const bundles=pair?[pack([lead,main[0]].filter(Boolean)),pack([main[1],tail].filter(Boolean))]:[pack(groups)];
      const inset=d.format==='strip'?margin*.56:margin;
      const leaf=Math.max(...bundles.map(b=>b.width))+2*inset;
      const opening=pair?36:0;
      const size=fit(leaf*bundles.length+opening,length+2*margin);
      const {scale,x,y,edge}=size;
      const across=result.w-edge*2;
      const lane=(across-opening*scale)/bundles.length;
      for(const [i,{width,rows}] of bundles.entries()){
        const left=result.w-edge-lane-i*(lane+opening*scale);
        art.paper.push(rect(left,edge,lane,result.h-edge*2));
        const right=left+(lane+width*scale)/2;
        for(const row of rows)place(row,right+row.offset*scale,y+margin*scale,scale);
      }
    }
    result.w=num(result.w);result.h=num(result.h);
    return result;
  }
  function artGlyphs(layout){return layout.extra?layout.items.concat(layout.extra):layout.items}
  function sealPath(seal,paths){
    const {w,h,cut}=seal;
    const edge=Math.min(w,h)*.048;
    const box=(inset)=>{
      const r=Math.min(w,h)*.065,x=inset,y=inset,right=w-inset,bottom=h-inset;
      return 'M'+num(x+r)+' '+num(y)+'H'+num(right-r)+'Q'+num(right)+' '+num(y)+' '+num(right)+' '+num(y+r)+
        'V'+num(bottom-r)+'Q'+num(right)+' '+num(bottom)+' '+num(right-r)+' '+num(bottom)+
        'H'+num(x+r)+'Q'+num(x)+' '+num(bottom)+' '+num(x)+' '+num(bottom-r)+
        'V'+num(y+r)+'Q'+num(x)+' '+num(y)+' '+num(x+r)+' '+num(y)+'Z';
    };
    // traceInk emits absolute M/L/Q coordinate pairs only. With an
    // even-odd fill the white cuts remain transparent on every paper.
    let d=box(0)+(cut==='red'?box(edge):'');
    for(const p of seal.letters){
      const ink=paths.get(p.g.id);
      if(!ink)throw Error('印文缺少轮廓');
      d+=ink.d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g,(_,x,y)=>
        num(p.localX+x*p.w/p.g.w)+' '+num(p.localY+y*p.h/p.g.h));
    }
    return d;
  }
  function artInfo(layout){
    const {art}=layout;
    if(!art)return {};
    return {paper:{format:formats[art.d.format][0],cm:art.cm,framePercent:art.d.frame,
      frameColor:art.d.mat,regions:art.paper},warnings:art.problems,
      additions:art.layers.map(layer=>{
        const items=layout.extra.filter(p=>p.layer===layer.key);
        const info=J.evidence(layer.plan,{w:layout.w,h:layout.h,items});
        return {role:names[layer.key],...(layer.cut?{cut:layer.cut==='red'?'朱文':'白文',color:art.d.sealColor}:{}),...info};
      })};
  }
  function layerCredit(layout){
    if(!layout?.art)return '';
    const {layers,problems}=layout.art;
    const lines=layers.map(l=>names[l.key]+' · '+J.attribution(l.plan));
    return lines.length||problems.length?'\n'+[...lines,...problems].join('\n'):'';
  }
  Object.assign(J,{formats,design,paperLayout,artGlyphs,sealPath,artInfo,layerCredit,
    paperColor:type=>Object.hasOwn(colors,type)?colors[type]:tone(type,colors.rice)});
})(globalThis.Jizi);
