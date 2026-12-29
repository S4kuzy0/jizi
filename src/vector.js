'use strict';
(function(J){
  const {min,max,hypot}=Math;
  const clamp01=t=>min(1,max(0,t));
  const num=x=>String(Math.round(x*100)/100);
  // Use the direction of the ink-paper transition to soften sampled steps.
  // At a local extremum the original sample dominates. This keeps narrow
  // strokes, tiny counters and the white streaks in a dry brush stroke.
  function field(alpha,w,h){
    const stride=w+10,size=stride*(h+10),offset=5*stride+5;
    const ink=new Float32Array(size),a=new Float32Array(size),b=new Float32Array(size),tmp=new Float32Array(size);
    let peak=0,mass=0,power=0;
    for(let y=0,k=0;y<h;y++){
      for(let x=0;x<w;x++,k++){
        const v=alpha[k];mass+=v;power+=v*v;
        ink[offset+stride*y+x]=v;
        if(v>peak)peak=v;
      }
    }
    if(!peak)throw Error('字图中未找到墨迹。');
    // Bring out pale, dry strokes when very little of the brush reaches
    // black. Leave transparent holes, solid ink and binary scans untouched.
    const pale=clamp01((.9-power/(mass*peak))*3.5);
    if(pale)for(let i=0;i<size;i++){
      const v=ink[i];
      if(v>0)ink[i]+=pale*.76*(peak-v)*min(1,v*3.3/peak);
    }
    function blur(src,out){
      for(let i=1;i<size-1;i++)tmp[i]=(src[i-1]+2*src[i]+src[i+1])*.25;
      for(let i=stride;i<size-stride;i++)out[i]=(tmp[i-stride]+2*tmp[i]+tmp[i+stride])*.25;
    }
    blur(ink,a);blur(a,a);
    const broad=clamp01((max(w,h)-50)/100);
    if(broad){blur(a,b);blur(b,b)}
    let top=0,area=0,band=0;
    for(let i=stride;i<size-stride;i++){
      const gx=a[i+1]-a[i-1],gy=a[i+stride]-a[i-stride];
      const edge=clamp01((Math.sqrt(gx*gx+gy*gy)/peak-.14)/.44);
      const blurValue=a[i]+broad*edge*(b[i]-a[i]);
      ink[i]+=(blurValue-ink[i])*edge;
      const t=clamp01(2*ink[i]/peak-.5);
      area+=t;
      if(t>0&&t<1)band++;
      if(ink[i]>top)top=ink[i];
    }
    // A thin line has two edges in almost the same place. Lower the
    // cutoff a little when their smoothed profiles lose ink coverage.
    const loss=clamp01((mass/255-area)*2.7/max(1,band));
    return {ink,stride,offset,mass:mass/255,level:min(peak*(.49995-.16*loss),top*.7)};
  }
  // Each cell edge has one ID shared with the adjacent cell. Trace the
  // half-coverage contour between pixel centres, including the outside rim.
  function rings(alpha,w,h){
    const {ink,stride,offset,mass,level}=field(alpha,w,h);
    const next=new Int32Array(2*ink.length),starts=[];
    function join(from,to){next[from]=to;starts.push(from)}
    for(let y=-1;y<h;y++){
      let i=offset+y*stride-1;
      for(let x=-1;x<w;x++,i++){
        const a=ink[i],b=ink[i+1],c=ink[i+stride+1],d=ink[i+stride];
        const code=(a>=level?1:0)|(b>=level?2:0)|(c>=level?4:0)|(d>=level?8:0);
        if(code===0||code===15)continue;
        const top=2*i,left=top+1,right=top+3,bottom=top+2*stride;
        switch(code){
          case 1:join(left,top);break;
          case 2:join(top,right);break;
          case 3:join(left,right);break;
          case 4:join(right,bottom);break;
          // Resolve diagonal saddles by the bilinear interpolant. For
          // exact ties favour a connected ink stroke over two loose dots.
          case 5:
            if((a-level)*(c-level)>=(b-level)*(d-level)){join(left,bottom);join(right,top)}
            else{join(left,top);join(right,bottom)}
            break;
          case 6:join(top,bottom);break;
          case 7:join(left,bottom);break;
          case 8:join(bottom,left);break;
          case 9:join(bottom,top);break;
          case 10:
            if((b-level)*(d-level)>=(a-level)*(c-level)){join(top,left);join(bottom,right)}
            else{join(top,right);join(bottom,left)}
            break;
          case 11:join(bottom,right);break;
          case 12:join(right,left);break;
          case 13:join(right,top);break;
          case 14:join(top,left);break;
        }
      }
    }
    const loops=[];
    let twiceArea=0;
    for(const start of starts)if(next[start]){
      const loop=[];
      let e=start;
      do{
        const i=e>>1,v=e&1,lo=ink[i],hi=ink[i+(v?stride:1)];
        const pos=(level-lo)/(hi-lo);
        const x=i%stride-4.5+(v?0:pos),y=Math.floor(i/stride)-4.5+(v?pos:0);
        loop.push([max(0,min(w,x)),max(0,min(h,y))]);
        const to=next[e];next[e]=0;e=to;
      }while(e&&e!==start);
      if(e!==start)throw Error('字形轮廓未闭合。');
      // Outer and inner edges run in opposite directions, so counters
      // subtract from the area even when a glyph has several islands.
      let [a,b]=loop.at(-1);
      for(const [x,y] of loop){twiceArea+=a*y-b*x;a=x;b=y}
      loops.push(loop);
    }
    const tone=2*mass/Math.abs(twiceArea);
    return {loops,opacity:tone<.97?max(.001,+tone.toFixed(3)):1};
  }
  // Split a closed contour into two arcs. Simplify each arc by chord
  // error. The explicit stack also accommodates large personal scans.
  function knots(loop,tol){
    let n=loop.length;
    if(n<9)return loop;
    const pts=loop.map(([x,y],i)=>{
      const a=loop[(i+n-1)%n],b=loop[(i+1)%n];
      return [x*.56+.22*(a[0]+b[0]),y*.56+.22*(a[1]+b[1])];
    });
    const first=pts[0];
    let far=0,mid=1;
    for(let i=1;i<n;i++){
      const d=(pts[i][0]-first[0])**2+(pts[i][1]-first[1])**2;
      if(d>far){far=d;mid=i}
    }
    pts.push(first);
    const keep=new Uint8Array(n),stack=[0,mid,mid,n];
    keep[0]=keep[mid]=1;
    while(stack.length){
      const j=stack.pop(),i=stack.pop();
      const [x,y]=pts[i],dx=pts[j][0]-x,dy=pts[j][1]-y,len=dx*dx+dy*dy;
      let best=tol*tol,at=-1;
      for(let k=i+1;k<j;k++){
        const u=pts[k][0]-x,v=pts[k][1]-y,t=len?clamp01((u*dx+v*dy)/len):0;
        const error=(u-dx*t)**2+(v-dy*t)**2;
        if(error>best){best=error;at=k}
      }
      if(at!==-1){keep[at]=1;stack.push(i,at,at,j)}
    }
    const reduced=pts.filter((_,i)=>keep[i]);
    return reduced.length>=3?reduced:pts.slice(0,n);
  }
  function curve(loop,tol,point){
    const pts=knots(loop,tol),n=pts.length;
    // Round each turn with a quadratic tangent to its two neighbours.
    // Tight corners use a short join to keep the point of the brush.
    let path='',first='',prior='';
    for(let i=0;i<n;i++){
      const [x,y]=pts[i],prev=pts[(i+n-1)%n],after=pts[(i+1)%n];
      const ax=prev[0]-x,ay=prev[1]-y,bx=after[0]-x,by=after[1]-y;
      const l=hypot(ax,ay),r=hypot(bx,by);
      if(!l||!r)continue;
      const turn=Math.sqrt(max(0,.5+.5*(ax*bx+ay*by)/(l*r)));
      const radius=(tol+.13)/max(.01,turn*turn);
      const u=min(.5,radius/l),v=min(.5,radius/r);
      const incoming=point(x+ax*u,y+ay*u),outgoing=point(x+bx*v,y+by*v);
      if(!path){first=incoming;path='M'+first}
      else if(prior!==incoming)path+='L'+incoming;
      path+='Q'+point(x,y)+' '+outgoing;
      prior=outgoing;
    }
    return path?path+'Z':'';
  }
  function traceInk(alpha,w,h,width=w,height=h){
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||alpha.length!==w*h)throw Error('字图尺寸不符。');
    const tol=min(.85,.22+max(w,h)*.0015);
    const {loops,opacity}=rings(alpha,w,h);
    const point=(x,y)=>num(x*width/w)+' '+num(y*height/h);
    const d=loops.map(loop=>curve(loop,tol,point)).join('');
    if(!d)throw Error('未能提取字形轮廓。');
    return {d,opacity};
  }
  const esc=s=>String(s).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'\uFFFD')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  function svg(w,h,title,info,body,cm){
    const size=cm?[''+cm[0]+'cm',''+cm[1]+'cm']:[w,h];
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size[0]+'" height="'+size[1]+'" viewBox="0 0 '+w+' '+h+'">\n'+
      '<title>'+esc(title)+'</title>\n<metadata>'+esc(JSON.stringify(info))+'</metadata>\n'+body+'</svg>\n';
  }
  function glyphSVG(g,{d,opacity}){
    const b=g.book,ch=g.form||g.ch;
    return svg(g.w,g.h,[ch,b.artist,b.name,b.script].filter(Boolean).join(' · '),{
      reference:g.id,character:ch,source:b.name,artist:b.artist,script:b.script,
      ...g.real?{page:g.src[0],line:g.src[1],order:g.order,box:[g.x,g.y,g.w,g.h]}:
        {index:g.ch,collection:b.label,file:g.line,notice:'仅风格标签，未核定原帖'},
      credit:['分字、去底、矢量描摹。',b.credit,b.scan,b.licence].filter(Boolean).join(' ')
    },'<path fill="#24201b" fill-rule="evenodd" opacity="'+opacity+'" d="'+esc(d)+'"/>\n');
  }
  // Same placement as the raster version, with one editable path per glyph.
  function* vectorMarks(layout,paths){
    const scale=x=>Number(x.toFixed(7));
    const rotate=({angle,x,y,w,h})=>angle?'rotate('+scale(angle)+' '+scale(x+w/2)+' '+scale(y+h/2)+') ':'';
    for(const p of layout.items.concat(layout.extra?.filter(p=>p.layer==='sign')||[]))if(p.g){
      const {g,x,y,w,h,t,column,opacity}=p;
      const outline=paths.get(g.id);
      if(!outline)throw Error('未找到「'+t.ch+'」的矢量字形。');
      yield {column:p.layer||column,index:t.index,d:outline.d,opacity:(opacity??1)*outline.opacity,
        transform:rotate(p)+'translate('+scale(x)+' '+scale(y)+') scale('+scale(w/g.w)+' '+scale(h/g.h)+')'};
    }
    for(const seal of layout.seals||[]){
      yield {column:seal.key,index:0,color:seal.color,d:J.sealPath(seal,paths),opacity:1,
        transform:rotate(seal)+'translate('+scale(seal.x)+' '+scale(seal.y)+')'};
    }
  }
  function sheetSVG(plan,layout,paths,opts={}){
    let last=null,body='';
    const {art,w,h}=layout;
    if(opts.paper&&opts.paper!=='clear'){
      const fill=J.paperColor(opts.paper);
      body+='<g id="paper">';
      if(art?.mat)body+='<path fill="'+art.d.mat+'" d="'+art.mat+'"/>';
      for(const region of art?.paper||['M0 0H'+w+'V'+h+'H0Z'])body+='<path fill="'+fill+'" d="'+region+'"/>';
      body+='</g>\n';
    }
    for(const m of vectorMarks(layout,paths)){
      if(last!==m.column){
        if(last!==null)body+='</g>\n';
        last=m.column;
        body+='<g id="'+(typeof last==='number'?'column-'+(last+1):'layer-'+last)+'">\n';
      }
      const group=typeof last==='number'?'char':last;
      body+='<path id="'+group+'-'+(m.index+1)+'" fill="'+(m.color||'#24201b')+'" fill-rule="evenodd" opacity="'+m.opacity+
        '" transform="'+m.transform+'" d="'+esc(m.d)+'"/>\n';
    }
    if(last!==null)body+='</g>\n';
    const info=J.evidence(plan,layout);
    if(opts.paper)info.paperColor=opts.paper;
    for(const layer of info.additions||[])for(const item of layer.characters){
      const ink=paths.get(item.reference);
      if(ink)item.inkOpacity=ink.opacity;
    }
    for(const item of info.characters)if(item.reference){
      item.inkOpacity=paths.get(item.reference).opacity;
    }
    info.credit='矢量描摹。'+info.credit;
    return svg(layout.w,layout.h,'集字 · '+plan.tokens.map(t=>t.ch).join(''),info,body,art?.cm);
  }
  Object.assign(J,{traceInk,glyphSVG,sheetSVG,vectorMarks});
})(globalThis.Jizi);
