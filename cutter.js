'use strict';
(function(J){
  const F=J.files,S=J.scan;
  function cutter({$,node,button,notice,changed}){
    const view=$('impView'),plane=$('impPlane'),cv=$('impImage'),svg=$('impBoxes');
    const tray=$('impGlyphs'),input=$('impText'),hint=$('impHint'),focusCoord=$('impCurrent');
    let page,mask,maskKey,rows=[],active=[0,0],zoom=1,ratio=1,mode='pick',gesture,timer,sequence=0,history=[];
    const clip=(v,l,h)=>Math.max(l,Math.min(v,h));
    const box=()=>page?.boxes?.[active[0]]?.[active[1]];
    const token=()=>rows[active[0]]?.[active[1]];
    const coord=(i,j)=>'第 '+(i+1)+(page.direction==='rows'?' 行':' 列')+' · 第 '+(j+1)+' 字';
    const current=(i,j)=>i===active[0]&&j===active[1];
    const el=(name,attrs)=>{
      const n=document.createElementNS('http://www.w3.org/2000/svg',name);
      for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
      return n;
    };
    function rect(b,cls,more={}){
      return el('rect',{x:b[0],y:b[1],width:b[2]-b[0],height:b[3]-b[1],class:cls,...more});
    }
    function controls(){
      $('impFrame').setAttribute('aria-pressed',mode==='crop');
      $('impFix').setAttribute('aria-pressed',mode==='glyph');
      $('impFix').disabled=!box();$('impFix').textContent=mode==='glyph'?'取消重框':'重框此字';
      $('impUndo').disabled=!history.length;
      $('impReading').disabled=!box();$('impReading').value=token()||'';
      $('impSkip').disabled=!box();
      focusCoord.textContent=box()?coord(...active):'';
      svg.classList.toggle('framing',mode!=='pick');
      hint.textContent=mode==='crop'?'拖框圈出全部正文，避开题签、题跋和印章。按 Esc 取消。':
        mode==='glyph'?'在图上拖出「'+token()+'」的范围。按 Esc 取消。':
        box()?'点字框，拖角点校正。也可在下方改释字或重新框此字。':'可先点「框正文」圈出需要取字的区域，再填入释文。';
    }
    function draw(){
      svg.replaceChildren();
      if(!page)return;
      svg.setAttribute('viewBox',[0,0,page.w,page.h].join(' '));
      const group=document.createDocumentFragment(),[l,t,r,b]=page.crop;
      group.append(el('path',{d:'M0,0H'+page.w+'V'+page.h+'H0Z M'+l+','+t+'H'+r+'V'+b+'H'+l+'Z',
        'fill-rule':'evenodd',fill:'#241a1180','pointer-events':'none'}));
      group.append(rect(page.crop,'cropBox'));
      for(const [i,col] of (page.boxes||[]).entries())for(const [j,a] of col.entries())
        group.append(rect(a,'cellBox'+(rows[i]?.[j]==='·'?' ignored':'')+(current(i,j)?' active':''),{'data-cell':i+'-'+j}));
      if(box()&&mode==='pick'){
        const a=box(),size=clip(10/ratio,2,Math.min(a[2]-a[0],a[3]-a[1])*.32);
        for(const [k,x,y] of [['nw',a[0],a[1]],['ne',a[2],a[1]],['sw',a[0],a[3]],['se',a[2],a[3]]]){
          group.append(el('rect',{x:x-size/2,y:y-size/2,width:size,height:size,rx:size*.15,
            class:'handle','data-handle':k,style:'cursor:'+k+'-resize'}));
        }
      }
      svg.append(group);controls();
    }
    function resize(center=false){
      if(!page||!view.clientWidth||!view.clientHeight)return;
      ratio=Math.max(.004,Math.min(3,(view.clientWidth-28)/page.w,(view.clientHeight-30)/page.h))*zoom;
      plane.style.width=page.w*ratio+'px';plane.style.height=page.h*ratio+'px';
      $('impFit').textContent=zoom===1?'适应':Math.round(zoom*100)+'%';
      $('impZoomIn').disabled=zoom>=8;$('impZoomOut').disabled=zoom<=1;
      draw();if(center)reveal();
    }
    function reveal(){
      const b=box()||page.crop;
      view.scrollTop=(b[1]+b[3])/2*ratio-view.clientHeight/2;
      view.scrollLeft=(b[0]+b[2])/2*ratio-view.clientWidth/2;
    }
    function choose(i,j,source){
      if(!rows[i]?.[j])return;
      active=[i,j];mode='pick';
      for(const btn of tray.querySelectorAll('button'))btn.setAttribute('aria-pressed',btn.dataset.cell===i+'-'+j);
      draw();
      if(source==='tray'&&zoom>1)reveal();
      if(source==='page'){
        const thumb=tray.querySelector('[data-cell="'+i+'-'+j+'"]'),pane=tray.closest('.impControls');
        if(thumb&&pane.scrollHeight>pane.clientHeight){
          const a=thumb.getBoundingClientRect(),b=pane.getBoundingClientRect();
          if(a.top<b.top||a.bottom>b.bottom)pane.scrollTop+=a.top-b.top-67;
        }
      }
    }
    function thumbnails(){
      const frag=document.createDocumentFragment();
      let missing=0;
      for(const [i,row] of rows.entries())for(const [j,ch] of row.entries()){
        const btn=button(null,()=>choose(i,j,'tray'));
        btn.setAttribute('aria-pressed',String(current(i,j)));btn.dataset.cell=i+'-'+j;
        const a=page.boxes[i][j];let glyph;
        if(ch!=='·')glyph=S.glyph(mask,a);
        if(glyph){
          const picture=F.paint(glyph),scale=Math.min(1,92/Math.max(glyph.w,glyph.h));
          const reduced=F.canvas(Math.max(1,Math.round(glyph.w*scale)),Math.max(1,Math.round(glyph.h*scale)));
          const ctx=F.context(reduced);ctx.imageSmoothingQuality='high';ctx.drawImage(picture,0,0,reduced.width,reduced.height);
          const im=node('img');im.src=reduced.toDataURL('image/png');im.alt='';btn.append(im);
          picture.width=0;reduced.width=0;
        }else if(ch==='·')btn.append('略过');
        else{btn.className='unread';btn.append('无墨');missing++}
        btn.title=coord(i,j)+'　'+ch;btn.append(node('span',ch));frag.append(btn);
      }
      if(!rows.length)frag.append(node('p','录入释文后，这里会逐字显示去底效果。'));
      tray.replaceChildren(frag);
      const n=rows.flat().filter(c=>c!=='·').length;
      $('impTextCount').textContent=rows.length+(page.direction==='rows'?' 行':' 列')+' · '+n+' 字'+(missing?' · '+missing+' 处无墨':'');
    }
    function snapshot(){
      history.push({crop:page.crop.slice(),boxes:page.boxes?structuredClone(page.boxes):null});
      if(history.length>28)history.shift();
    }
    function refresh(force=false,reink=false){
      clearTimeout(timer);timer=0;
      if(!page)return;
      try{
        const old=rows;rows=F.transcription(page);
        const key=[...page.crop,page.level,page.tone,page.seals,S.ruleAxes(page)].join();
        if(!mask||reink||key!==maskKey){mask=F.mask(cv,page);maskKey=key}
        if(rows.length!==old.length||old.some((row,i)=>row.length!==rows[i].length))history=[];
        if(force)page.boxes=null;
        page.boxes=S.regions(mask,page,rows);
        if(!box())active=[0,0];
        draw();thumbnails();notice('');
      }catch(e){
        rows=[];page.boxes=null;draw();tray.replaceChildren();
        $('impTextCount').textContent='请检查释文';notice(e.message,true);
      }
    }
    const schedule=(reink=false)=>{
      changed();clearTimeout(timer);timer=setTimeout(()=>refresh(false,reink),160);
    };
    function flush(){if(timer)refresh(false,true)}
    function label(){
      const horizontal=page.direction==='rows';
      $('impCountLabel').textContent=horizontal?'每行字数':'每列字数';
      input.placeholder=horizontal?'每行对应原帖一行，如\n天地玄黄\n宇宙洪荒':'按原帖顺序录入，每列一行\n天地玄黄\n宇宙洪荒';
      $('impTextTip').textContent=(horizontal?'按原图从左到右，每行换行。':'每列换行。')+'标点不占字位，跳过一字填「·」。';
      $('impLevelVal').textContent=String(page.level);
    }
    async function show(next){
      clearTimeout(timer);timer=0;page=null;mask=null;rows=[];history=[];gesture=null;mode='pick';
      active=[0,0];zoom=1;
      const run=++sequence;
      const source=await F.raster(next.image);
      if(run!==sequence){source.width=0;return}
      if(next.w!==source.width||next.h!==source.height)throw Error('图版与字框的尺寸不符，请重新选图。');
      page=next;cv.width=page.w;cv.height=page.h;
      F.context(cv).drawImage(source,0,0);source.width=0;
      input.value=page.text;$('impCount').value=page.count||'';
      $('impDirection').value=page.direction;$('impTone').value=page.tone;
      $('impLevel').value=page.level;$('impSeals').checked=page.seals;
      $('impMount').checked=page.mount!==false;
      $('impSplit').value=page.even?'even':'ink';
      label();resize();refresh();
      requestAnimationFrame(()=>{if(page===next)resize(true)});
    }
    function frame(next){
      flush();mode=next===mode?'pick':next;
      if(mode==='crop'){zoom=1;resize(true)}
      draw();
      if(mode!=='pick'&&window.innerWidth<=735)document.querySelector('.impMain').scrollTop=0;
    }
    function point(e){
      const b=svg.getBoundingClientRect();
      return [clip(Math.round((e.clientX-b.left)*page.w/b.width),0,page.w),
        clip(Math.round((e.clientY-b.top)*page.h/b.height),0,page.h)];
    }
    svg.addEventListener('pointerdown',e=>{
      if(!page||e.button!==0||gesture)return;
      flush();
      const handle=e.target.dataset.handle,cell=e.target.dataset.cell;
      if(!handle&&mode==='pick'){
        if(cell)choose(...cell.split('-').map(Number),'page');
        return;
      }
      e.preventDefault();
      const a=box(),anchor=handle?[a[handle.includes('e')?0:2],a[handle.includes('s')?1:3]]:point(e);
      const guide=rect([anchor[0],anchor[1],anchor[0],anchor[1]],'drawing');
      svg.append(guide);gesture={id:e.pointerId,anchor,guide,type:handle?'glyph':mode};
      svg.setPointerCapture(e.pointerId);
    });
    function range(e){
      const [x,y]=point(e),[u,v]=gesture.anchor;
      return [Math.min(x,u),Math.min(y,v),Math.max(x,u),Math.max(y,v)];
    }
    svg.addEventListener('pointermove',e=>{
      if(gesture?.id!==e.pointerId)return;
      const preview=rect(range(e),'drawing');
      gesture.guide.replaceWith(preview);gesture.guide=preview;
    });
    svg.addEventListener('pointerup',e=>{
      if(gesture?.id!==e.pointerId)return;
      const {type}=gesture,b=range(e);gesture=null;
      if(b[2]-b[0]<4||b[3]-b[1]<4){draw();notice('请按住拖动，圈出完整的笔画。',true);return}
      snapshot();
      if(type==='crop')page.crop=b;
      else page.boxes[active[0]][active[1]]=b;
      mode='pick';changed();refresh(type==='crop');
    });
    svg.addEventListener('pointercancel',()=>{gesture=null;draw()});
    function cancel(){if(mode==='pick'&&!gesture)return false;mode='pick';gesture=null;draw();return true}
    function resetBox(full){
      flush();snapshot();mode='pick';if(full)page.crop=[0,0,page.w,page.h];changed();refresh(true);
    }
    $('impAll').onclick=()=>resetBox(true);
    $('impFrame').onclick=()=>frame('crop');$('impFix').onclick=()=>frame('glyph');
    $('impRedo').onclick=()=>resetBox(false);
    $('impUndo').onclick=()=>{
      flush();const prev=history.pop();if(!prev)return;
      Object.assign(page,prev);mode='pick';changed();refresh();
    };
    $('impRotate').onclick=()=>{
      if(!page)return;flush();
      const {w,h}=page,rot=F.canvas(h,w),ctx=F.context(rot);
      ctx.translate(h,0);ctx.rotate(Math.PI/2);ctx.drawImage(cv,0,0);
      const old=page.crop;
      page.image=rot.toDataURL('image/webp',.97);page.w=h;page.h=w;
      page.crop=[h-old[3],old[0],h-old[1],old[2]];page.boxes=null;
      cv.width=h;cv.height=w;F.context(cv).drawImage(rot,0,0);rot.width=0;
      history=[];zoom=1;mode='pick';changed();resize(true);refresh(true,true);
    };
    const grow=k=>{zoom=clip(zoom*k,1,8);resize(true)};
    $('impZoomIn').onclick=()=>grow(1.5);$('impZoomOut').onclick=()=>grow(1/1.5);$('impFit').onclick=()=>grow(0);
    const transcription=()=>{if(page){page.text=input.value;schedule()}};
    input.oninput=e=>{if(!e.isComposing)transcription()};
    input.addEventListener('compositionend',transcription);
    input.onblur=()=>{if(page&&input.value!==page.text)transcription();flush()};
    $('impCount').oninput=e=>{
      if(!page)return;
      page.count=clip(Math.floor(Number(e.target.value)||0),0,220);schedule();
    };
    $('impCount').onblur=e=>{if(page)e.target.value=page.count||''};
    function reading(value){
      if(!box())return;
      const glyphs=S.lines(value).flat();
      if(glyphs.length!==1){notice('选中的字位只能填一个汉字，或填「·」跳过。',true);controls();return}
      let count=0;
      for(let i=0;i<active[0];i++)count+=rows[i].length;
      const pos=count+active[1];let k=0;
      page.text=Array.from(page.text,c=>(S.han.test(c)||'·□○?？'.includes(c))&&k++===pos?glyphs[0]:c).join('');
      input.value=page.text;changed();refresh();
    }
    $('impReading').onchange=e=>reading(e.target.value);
    $('impReading').onfocus=e=>e.target.select();
    $('impReading').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')e.target.blur()};
    $('impSkip').onclick=()=>reading('·');
    $('impDirection').onchange=e=>{if(page){page.direction=e.target.value;history=[];label();changed();refresh(true)}};
    $('impSplit').onchange=e=>{if(page){page.even=e.target.value==='even';resetBox(false)}};
    $('impTone').onchange=e=>{if(page){page.tone=e.target.value;changed();refresh(false,true)}};
    $('impSeals').onchange=e=>{if(page){page.seals=e.target.checked;changed();refresh(false,true)}};
    $('impMount').onchange=e=>{if(page){page.mount=e.target.checked;changed();refresh(false,true)}};
    $('impLevel').oninput=e=>{if(page){page.level=+e.target.value;label();schedule(true)}};
    if(window.ResizeObserver)new ResizeObserver(()=>requestAnimationFrame(()=>resize())).observe(view);
    else window.addEventListener('resize',()=>resize());
    function clear(){
      sequence++;clearTimeout(timer);timer=0;page=null;mask=null;mode='pick';gesture=null;rows=[];history=[];
      cv.width=0;cv.height=0;svg.replaceChildren();tray.replaceChildren();input.value='';
    }
    return {show,flush,clear,cancel,choose,resize};
  }
  J.cutter=cutter;
})(globalThis.Jizi);
