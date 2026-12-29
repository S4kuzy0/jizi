'use strict';
(function(J){
  const $=id=>document.getElementById(id);
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;
  };
  const opt=(v,text)=>{const o=node('option',text);o.value=v;return o};
  function button(label,click,cls){
    const el=node('button',label,cls);el.addEventListener('click',click);return el;
  }
  function link(url,label){
    const el=node('a',label);el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el;
  }
  function fail(err){
    $('sheet').setAttribute('aria-busy','false');
    $('error').hidden=false;
    $('error').textContent='未能完成排字。'+err.message;
    console.error(err);
  }
  let picker,prior,studio,importer;
  let design=J.design(),strategy='auto',edition=0;
  const sourceNames={primary:'本帖',other:'同书家同书体借字',peer:'同书体借字',style:'整篇字库',missing:'缺字'};
  const sourceName=t=>t.kind==='style'&&plan.supplement?'同体字库补字':t.sameAlbum?'同册同体借字':sourceNames[t.kind];
  const short={chibi:'赤壁赋',shitie:'诗帖',luoshen:'洛神赋',qian:'千字文',letter:'十一札',letter2:'二札',letter8:'八札',letter10:'十札',lanting:'兰亭序',shusu:'蜀素帖',ting:'黄庭经',yong:'草书千文',xi:'西狭颂',lian:'七言联',he:'何款',zhao:'赵款',mi:'米款',wang:'王款'};
  const txt=$('text'),sheet=$('sheet'),pane=$('viewport'),dialog=$('modal');
  let lib,plan,geometry,selected=-1,edits={},mag=1,mode='script',paper='rice',guide=false;
  let request=0,timer,typing=false,tooLong=false;
  const renderer=J.renderer({
    create(w,h){const c=node('canvas');c.width=w;c.height=h;return c},
    load(url){const im=new Image();im.src=url;return im.decode().then(()=>im)}
  });
  const config=()=>({
    strategy,edition,manner:$('manner').value,format:design.format,
    preferMi:$('preferMi').checked,rhythm:$('rhythm').checked,
    mode,useStyles:mode==='script'&&$('useStyles').checked,book:picker.key,artist:$('hand').value,script:$('script').value,limit:+$('limit').value,breaks:$('breaks').value,
    alignment:$('center').checked?'center':'top',gutterOffset:+$('gutter').value-134,
    tracking:+$('tracking').value,margin:+$('margin').value
  });
  function read(){
    return {text:txt.value,options:config(),design,edits,paper,vector:$('vector').checked,
      restored:!!$('restored')?.checked};
  }
  function paintChoice(next){
    paper=next;
    for(const b of document.querySelectorAll('[data-paper]'))press(b,b.dataset.paper===paper);
  }
  function apply(work,history=false){
    const o=work.options;
    const keepPanel=history&&studio.paper,i=selected;
    const keepDetail=history&&i>=0&&txt.value===work.text;
    clearPrior();txt.value=work.text;mode=o.mode;design=work.design;strategy=o.strategy;edition=o.edition;
    $('preferMi').checked=o.preferMi;$('useStyles').checked=o.useStyles;picker.setSource(o.book,o);
    for(const [id,val] of Object.entries({manner:o.manner,limit:o.limit,breaks:o.breaks,tracking:o.tracking,
      margin:o.margin,gutter:o.gutterOffset+134}))$(id).value=val;
    $('rhythm').checked=o.rhythm;$('center').checked=o.alignment==='center';$('vector').checked=work.vector;
    if($('restored')){$('restored').checked=work.restored;renderer.setRestoration(work.restored)}
    for(const b of document.querySelectorAll('[data-mode]'))press(b,b.dataset.mode===mode);
    paintChoice(work.paper);
    edits=work.edits;selected=keepDetail?i:-1;mag=1;
    if(!keepDetail){showTools();studio.showTab(keepPanel)}
    sliders();update();
    if(!history)showPreview();
  }
  function adorn(work){
    const reflow=design.format!==work.design.format;
    design=work.design;paintChoice(work.paper);
    if(reflow){mag=1;update()}else render();
  }
  // Leave original strips alone. Only trace book and variant thumbnails
  // that enter the viewport, including while scrolling a long sample list.
  const thumbs=new Map();
  const visible=window.IntersectionObserver&&new IntersectionObserver(entries=>{
    const batch=[];
    for(const {target:img,isIntersecting} of entries)if(isIntersecting){
      const g=thumbs.get(img);
      visible.unobserve(img);thumbs.delete(img);
      if(g&&img.isConnected)batch.push([img,g]);
    }
    if(batch.length)traceThumbs(batch);
  });
  async function traceThumbs(batch){
    for(const [img,g] of batch){
      if(!img.isConnected)continue;
      try{
        const ink=await renderer.outline(g);
        if(img.isConnected)img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(J.glyphSVG(g,ink));
      }catch{/* Keep the original thumbnail when the scan cannot be traced. */}
    }
  }
  let queued=false;
  function watchThumbs(){
    queued=false;
    for(const [img] of thumbs){
      if(img.isConnected)visible.observe(img);
      else{visible.unobserve(img);thumbs.delete(img)}
    }
  }
  function picture(g){
    const el=node('img');
    el.alt=g.real?g.ch:g.ch+'（字库）';el.src='data:image/png;base64,'+g.png;
    if(visible&&$('vector').checked){
      thumbs.set(el,g);
      if(!queued){queued=true;queueMicrotask(watchThumbs)}
    }
    return el;
  }
  function facsimile(g){
    const el=node('img');el.alt='原行　'+g.src[5];
    el.src='data:image/jpeg;base64,'+g.src[6];return el;
  }
  function press(el,yes){el.setAttribute('aria-pressed',String(yes))}
  let screenScale=1,resizeTimer;
  const previewScale=()=>$('vector').checked?2.3:Math.max(2.3,Math.min(12,screenScale));
  function sizeSheet(resetScroll=false){
    if(!geometry)return;
    const isPhone=window.matchMedia('(max-width:780px)').matches;
    const k=Math.min(Math.max(48,pane.clientWidth*.91)/geometry.w,Math.max(48,pane.clientHeight-(isPhone?20:42))/geometry.h);
    sheet.style.width=geometry.w*k*mag+'px';sheet.style.height=geometry.h*k*mag+'px';
    const before=previewScale();
    screenScale=k*mag*(window.devicePixelRatio||1);
    if(before!==previewScale()){
      clearTimeout(resizeTimer);
      resizeTimer=setTimeout(()=>{if(!timer&&!typing)render()},80);
    }
    $('zoom').textContent=Math.round(mag*100)+'%';
    $('less').disabled=mag<=.5;$('more').disabled=mag>=6;
    if(resetScroll){pane.scrollLeft=pane.scrollWidth;pane.scrollTop=0}
  }
  function zoom(next){
    const old=mag,midX=(pane.scrollLeft+pane.clientWidth*.5)/Math.max(1,pane.scrollWidth);
    const midY=(pane.scrollTop+pane.clientHeight*.5)/Math.max(1,pane.scrollHeight);
    mag=J.clamp(+next.toFixed(3),.5,6);sizeSheet(false);
    if(old<=1&&mag>1){
      pane.scrollLeft=pane.scrollWidth;pane.scrollTop=0;
    }else{
      pane.scrollLeft=midX*pane.scrollWidth-pane.clientWidth*.5;
      pane.scrollTop=midY*pane.scrollHeight-pane.clientHeight*.5;
    }
  }
  function highlight(){
    for(const b of $('hits').children)press(b,+b.dataset.i===selected);
  }
  function touchTargets(){
    const doc=document.createDocumentFragment();
    for(const p of geometry.items){
      const {index,ch,g}=p.t;
      const el=button('',()=>choose(index));
      el.setAttribute('aria-label','第 '+(index+1)+' 字 '+ch+'，'+sourceName(p.t)+' '+(g?.book.name||''));
      el.title=ch+' · '+(g?.book.name||'此范围缺字')+'　点击查看';
      el.dataset.i=index;
      if(p.angle)el.style.transform='rotate('+p.angle+'deg)';
      if(edits[index]?.locked){el.dataset.locked='true';el.title+=' · 已锁定'}
      const dh=Math.min(12,Math.max(0,(42-p.h)/2)),dw=Math.min(13,Math.max(0,(58-p.w)/2));
      Object.assign(el.style,{left:100*(p.x-dw)/geometry.w+'%',top:100*(p.y-dh)/geometry.h+'%',
        width:100*(p.w+2*dw)/geometry.w+'%',height:100*(p.h+2*dh)/geometry.h+'%'});
      doc.append(el);
    }
    $('hits').replaceChildren(doc);highlight();
  }
  function summary(){
    const {main,stats:s,tokens,plans}=plan,n=tokens.length;
    const collection=plan.mode==='collection';
    const identified=main&&n&&(n!==s.missing||picker.key!=='auto');
    $('count').textContent=n+' 字';
    $('coverage').textContent=n?(collection?'字库 ':'主帖 ')+(collection?s.style:s.primary)+' / '+n+' 字':'';
    $('coverage').title=n?'全篇 '+n+' 字，'+(s.missing?'还缺 '+s.missing+' 字':'已集齐'):'';
    $('artist').textContent=identified?(s.peer||plan.supplement&&s.style?'主帖 · ':'')+main.artist+(collection?'款':''):'';
    $('bodyStyle').textContent=identified?main.script:'';
    $('title').textContent=!n?'待题字':!identified?'未找到对应字形':collection?'整篇字库':'《'+main.name+'》'+(main.personal?' · 自录':'');
    $('summary').textContent=n?geometry.axes.length+' 列 · '+n+' 字':'';
    $('hand').title=identified?'主帖书家 · '+main.artist:'主帖书家';
    picker.refresh(plan);
    $('mode').hidden=collection;
    const family=main?.real?lib.works.filter(b=>J.compatible(b,main)):[];
    const shared=main?.real&&!main.isolated&&mode==='script';
    $('modeTip').textContent=collection?'全篇只取这一款字库，未核定原帖。':
      mode==='strict'?'只取本帖原字，缺字留白。':
      main?.isolated?'自录帖未署名，只取本帖原字。':
      mode==='script'?'本帖优先，先找同书家，再借其他书家的'+(identified?main.script:'同体')+'原字。':
      !identified?'先取主帖，缺字只查同一书家、同一书体的其他帖。':
      family.length>1?((main.album?'同册优先，':'')+'缺字只查'+main.artist+'的另外 '+(family.length-1)+' 件'+main.script+'作品。'):
      main.artist+'的'+main.script+'仅收此帖，缺字留白。';
    const offer=plan.offer,checked=$('useStyles').checked;
    $('styleOption').hidden=!lib.styles.length||mode!=='script'||collection||main?.isolated||!(offer||checked);
    $('styleCount').textContent=offer?(checked?'已用':'可用')+offer.book.name+'补 '+(checked?s.style:offer.count)+' 字，未核定原帖。':
      shared&&s.missing?'同体字库没有适合的字。':'有缺字时才查同体字库。';
    const album=tokens.filter(t=>t.sameAlbum).length,other=s.other-album;
    const details=[s.primary&&'本帖 '+s.primary+' 字',album&&'同册借入 '+album+' 字',
      other&&'同书家同书体借入 '+other+' 字',
      s.peer&&'同体跨书家借入 '+s.peer+' 字',
      s.style&&(collection?'字库 ':'同体字库补入 ')+s.style+' 字',s.missing&&'缺 '+s.missing+' 字'].filter(Boolean).join(' · ');
    $('note').replaceChildren(n?details:'从右向左，逐列排写');
    if(n&&selected<0)$('note').append(node('span','　点字可换形、看原行','noteHint'));
    $('export').disabled=!n||tooLong;$('showList').disabled=!n||tooLong;
    const notice=$('alert');notice.replaceChildren();
    if(s.missing){
      const a=tokens.filter(t=>!t.g),names=[...new Set(a.map(t=>t.ch))];
      const para=node('div','缺 '+s.missing+' 字，留白　');
      for(const ch of names.slice(0,12))para.append(button(ch,()=>choose(a.find(t=>t.ch===ch).index)));
      if(names.length>12)para.append('等 '+names.length+' 字');
      notice.append(para);
    }
    notice.hidden=!notice.childElementCount;
    const freeScript=$('script').value==='auto'&&picker.key==='auto';
    const alt=mode!=='strict'&&!main?.isolated&&s.missing&&main?.real&&plans.find(p=>!p.book.real&&
      (p.book.artist===main.artist||!identified&&$('hand').value==='auto')&&
      (freeScript||p.book.script===main.script)&&p.hit>n-s.missing);
    const swap=plan.swap&&s.missing&&plan.swap.total>n-s.missing?plan.swap:null;
    $('whole').hidden=!alt&&!swap;
    if(swap){
      $('whole').textContent='整篇换'+swap.script+' · 原帖 '+swap.original+' 字＋字库 '+swap.count+' 字';
      $('whole').title='整篇重排，在新书体中用一款同体字库补缺。字库字未核定原帖。';
      $('whole').onclick=()=>{
        picker.setSource('auto',{artist:$('hand').value,script:swap.script});
        $('useStyles').checked=true;update(true);showPreview();
      };
    }else if(alt){
      $('whole').textContent='整篇改用'+alt.book.name+'字库 · '+alt.hit+'/'+n;
      $('whole').title='整篇替换，原帖字形和微调将重新选择。字库未核定原帖。';
      $('whole').onclick=()=>picker.selectBook(alt.book.key);
    }
    $('empty').hidden=!!n;
  }
  // Keep the paper, live SVG ink and selection targets on one coordinate grid.
  function displayInk(layout,paths){
    const layer=$('inkLayer'),fragment=document.createDocumentFragment();
    layer.setAttribute('viewBox','0 0 '+layout.w+' '+layout.h);
    if(paths)for(const m of J.vectorMarks(layout,paths)){
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',m.d);
      if(m.color)path.setAttribute('fill',m.color);
      path.setAttribute('opacity',m.opacity);
      path.setAttribute('transform',m.transform);
      fragment.append(path);
    }
    layer.replaceChildren(fragment);
  }
  async function render(restart=false){
    if(tooLong)return;
    sheet.setAttribute('aria-busy','true');
    const current=++request,vector=$('vector').checked;
    try{
      const layout=geometry=J.paperLayout(lib,plan,config(),edits,design);
      summary();sizeSheet(restart);touchTargets();
      studio.reflect(plan,layout);
      clearTimeout(resizeTimer);
      const scale=previewScale();
      const paths=vector?await renderer.outlines(layout,()=>current!==request):null;
      if(current!==request)return;
      const canvas=await renderer.draw(layout,{scale,proof:true,guide,paper,paperOnly:vector});
      if(current!==request)return;
      canvas.id='view';canvas.setAttribute('aria-hidden','true');
      $('view').replaceWith(canvas);
      displayInk(layout,paths);
      sheet.classList.toggle('transparent',paper==='clear');
      sheet.classList.toggle('cutPaper',!!layout.art&&!layout.art.mat&&['fan','couplet'].includes(design.format));
      $('error').hidden=true;sheet.setAttribute('aria-busy','false');
    }catch(e){if(current===request)fail(e)}
  }
  // Keep hand-picked forms when editing punctuation or extending a sentence.
  // New or replaced text never inherits a lock from a different character.
  function retained(){
    if(!plan||!Object.keys(edits).length)return {};
    const old=plan.tokens,now=J.parse(txt.value,config()).flat(),kept={};
    let a=0,b=0;
    while(a<old.length&&a<now.length&&old[a].ch===now[a].ch){
      if(edits[a])kept[a]=edits[a];a++;
    }
    while(old.length-b>a&&now.length-b>a&&old.at(-b-1).ch===now.at(-b-1).ch){
      const k=old.length-b-1;
      if(edits[k])kept[now.length-b-1]=edits[k];
      b++;
    }
    return kept;
  }
  function update(restart=false,keep=false){
    clearTimeout(timer);timer=0;
    tooLong=Array.from(txt.value).length>1600;
    if(tooLong){
      request++;$('error').hidden=false;
      $('error').textContent='本次最多排 1,600 个字符（含标点和换行）。已保留全文，请分段排写。';
      $('count').textContent='超过 1,600 字符';
      for(const o of $('script').options)o.title=o.textContent=o.value==='auto'?'自动':o.value;
      $('coverage').textContent=$('coverage').title='';$('alert').hidden=true;
      $('export').disabled=$('showList').disabled=$('compare').disabled=$('remix').disabled=true;
      sheet.setAttribute('aria-busy','false');return;
    }
    sheet.setAttribute('aria-busy','true');
    try{
      if(restart){
        const same=plan&&plan.tokens.map(t=>t.ch).join('')===J.parse(txt.value,config()).flat().map(t=>t.ch).join('');
        mag=1;selected=-1;
        edits=keep?retained():same?Object.fromEntries(Object.entries(edits).filter(([,e])=>e.locked)):{};
        if(!keep&&!same)edition=0;
        showTools();
      }
      plan=J.compose(lib,txt.value,config(),edits);
      let removed=0;
      for(const [i,e] of Object.entries(edits))if(e.id&&plan.tokens[i]?.g?.id!==e.id){
        if(e.locked)removed++;
        delete edits[i];
      }
      if(removed)studio.message(removed+' 个锁定字不在当前取字范围内，已解除。可以撤销。');
      if(selected>=0)detail();
      return render(restart);
    }catch(e){fail(e)}
  }
  function schedule(){
    clearTimeout(timer);request++;
    if(typing)return;
    sheet.setAttribute('aria-busy','true');
    timer=setTimeout(()=>update(true,true),115);
  }
  function flush(){if(timer)update(true,true);return !tooLong&&plan.tokens.length>0}
  function sliders(){
    for(const el of document.querySelectorAll('.sliders input[type=range]')){
      const v=+el.value,offset={gutter:134,margin:73,size:100}[el.id]||0;
      const d=v-offset;
      const natural=$('rhythm').checked&&(el.id==='tracking'||el.id==='gutter')?'随帖':'原值';
      const formatted=el.id==='size'?v+'%':d===0?natural:(d>0?'+':'')+d;
      el.nextElementSibling.textContent=formatted;
      el.style.setProperty('--portion',(100*(v-el.min)/(el.max-el.min))+'%');
    }
  }
  function showPreview(){
    if(window.matchMedia('(max-width:780px)').matches)document.body.scrollTop=0;
  }
  function showTools(){
    $('detail').hidden=true;$('mainTools').hidden=false;studio?.showTab(false);
  }
  function leave(){
    selected=-1;showTools();highlight();summary();
    document.querySelector('.tools').scrollTop=0;
  }
  function choose(i){
    if(tooLong||!plan.tokens[i]||timer)return;
    selected=i;$('mainTools').hidden=true;$('detail').hidden=false;
    detail();highlight();summary();
    const b=$('hits').children[i];
    if(b&&mag>1){
      const a=b.getBoundingClientRect(),v=pane.getBoundingClientRect();
      if(a.left<v.left||a.right>v.right)pane.scrollLeft+=(a.left+a.right-v.left-v.right)*.5;
      if(a.top<v.top||a.bottom>v.bottom)pane.scrollTop+=(a.top+a.bottom-v.top-v.bottom)*.5;
    }
    document.querySelector('.tools').scrollTop=0;
    showPreview();
  }
  function detail(){
    const t=plan.tokens[selected];if(!t)return;
    const {g,allowed,alternatives}=t,adjust=edits[selected]||{};
    $('glyphTitle').textContent='「'+t.ch+'」'+(g&&(g.real||g.form!==g.ch)&&g.form!==t.ch?' 取「'+g.form+'」':'');
    $('at').textContent=(selected+1)+' / '+plan.tokens.length;
    $('which').textContent=sourceName(t)+(adjust.locked?' · 已锁定':adjust.id?' · 已选定':'');
    $('prev').disabled=!selected;$('next').disabled=selected===plan.tokens.length-1;
    const origin=$('origin'),options=$('choices');
    origin.replaceChildren();options.replaceChildren();$('nudge').hidden=$('saveGlyph').hidden=!g;
    if(!g){
      const main=plan.main;
      const range=!main?'当前范围':!main.real?main.name+'字库':mode==='strict'?'《'+main.name+'》':
        mode==='script'&&!main.isolated?main.script+'原帖'+(plan.supplement?'和所选字库':''):
        main.artist+'的'+main.script+'原帖';
      const hint=node('p',range+'中未找到「'+t.ch+'」。导出时保留空位。');
      hint.style.gridColumn='1 / -1';origin.append(hint);
    } else if(g.real){
      const strip=node('div',null,'strip'),img=facsimile(g),mark=node('i');
      const horizontal=g.src[7]?.horizontal;
      if(horizontal)strip.classList.add('horizontal');
      const top=g.src[3],bottom=g.src[4];
      const place=()=>{
        if(horizontal){
          const w=img.clientWidth,meta=g.src[7];
          if(!w)return;
          const x=(g.x-meta.left)/(meta.right-meta.left)*w,ww=g.w/(meta.right-meta.left)*w;
          const off=J.clamp(strip.clientWidth/2-x-ww/2,Math.min(0,strip.clientWidth-w),0);
          img.style.left=off+'px';mark.style.left=(x+off)+'px';mark.style.width=ww+'px';return;
        }
        const h=img.clientHeight;
        if(!h)return;
        const y=(g.y-top)/(bottom-top)*h,hh=g.h/(bottom-top)*h;
        const off=J.clamp(strip.clientHeight/2-y-hh/2,Math.min(0,strip.clientHeight-h),0);
        img.style.top=off+'px';mark.style.top=(y+off)+'px';mark.style.height=hh+'px';
      };
      img.onload=place;strip.append(img,mark);
      const caption=node('div');
      caption.append(node('p',g.book.artist+' · '+g.book.script+'《'+g.book.name+'》'+(g.book.personal?' · 自录':'')),
        node('small','图版 '+g.src[0]+' · 采录第 '+g.src[1]+(horizontal?' 行':' 列')+' · 第 '+g.order+' 字'),
        node('small',g.src[5]),
        button('看完整原行',()=>original(g),'link'));
      origin.append(strip,caption);requestAnimationFrame(place);
    }else{
      const caption=node('div');caption.append(node('p',g.book.name+' · 字库'),
        node('small','未核定原帖。简繁合并索引可能有异体或同形字，请核对字义。'),node('small','图号 '+g.line));
      origin.append(picture(g),caption);
    }
    const other=$('otherForms'),more=$('alternatives');
    other.hidden=!alternatives.length;other.open=alternatives.includes(g);
    more.replaceChildren();
    function candidate(r,box,extra=false){
      const b=button(null,()=>{
        const top=box.scrollTop;
        edits[selected]={...edits[selected],id:r.id};update();
        box.scrollTop=top;
      });
      press(b,r===g);b.title=r.real?r.book.artist+' · '+r.book.script+' · '+r.book.name+' · 图版 '+r.src[0]+' · 第 '+r.src[1]+' 列':r.book.name+' · 字库 '+r.line;
      const label=short[r.book.key]||(r.real?r.book.name.slice(0,5):r.book.artist+'款');
      b.setAttribute('aria-label',r.form+' · '+b.title);b.append(picture(r),node('span',extra?r.form+' · '+label:label));box.append(b);
    }
    for(const r of allowed)candidate(r,options);
    for(const r of alternatives)candidate(r,more,true);
    options.hidden=!allowed.length;
    const desc=[allowed.length+' 个字例',t.linked?'承接上字原位':'',t.uncertain?'留意简繁字义':''].filter(Boolean);
    $('choiceHint').textContent=g?desc.join(' · '):'当前范围没有候选';
    $('size').value=Math.round(100*(adjust.size||1));$('moveX').value=adjust.x||0;$('moveY').value=adjust.y||0;
    sliders();studio.detail();
  }
  function open(title){
    dialog.classList.remove('exampleDialog','wideFolio');
    $('dtitle').textContent=title;
    const body=$('dcontent');body.replaceChildren();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;return body;
  }
  function original(g){
    const body=open('《'+g.book.name+'》原行');
    const img=facsimile(g);img.className='fullStrip';
    if(g.src[5].includes('·'))body.append(node('p','行文中的「·」表示重文号、涂改或未单独取字处。'));
    const horizontal=g.src[7]?.horizontal;
    if(horizontal)img.classList.add('horizontal');
    body.append(node('p','图版 '+g.src[0]+(horizontal?'，自左向右第 ':'，自上而下第 ')+g.order+' 字为「'+g.ch+'」。'),
      node('p',g.src[5]),img,node('p',g.book.credit));
    if(g.book.scan)body.append(link(g.book.scan,'打开图版来源 ↗'));
  }
  function sources(){
    const body=open('字帖与出处');
    const count=lib.works.reduce((n,b)=>n+b.rows.length,0);
    body.append(node('p','收录 '+lib.works.length+' 件原帖、'+count.toLocaleString('zh-CN')+' 个原帖字例。自动择帖默认优先米芾，条件相同时先选《蜀素帖》。手选书家、书体或主帖时以你的选择为准。取消「米芾优先」后按整篇可取字数择帖。展开「书体」可比较各书体还缺几个字。默认先用主帖，再查同册、同书家，最后查其他书家的同体原帖。可切换到「同书家同书体」或「只用本帖」。行楷、行书、行草、草书与章草分别检索。自动检索在本机完成。'));
    const input=node('input',null,'findSource'),rows=node('div'),message=node('span',null,'hint');
    input.type='search';input.placeholder='查书家、帖名、书体或原文';input.maxLength=120;
    input.id='sourceSearch';input.setAttribute('aria-label',input.placeholder);
    message.setAttribute('role','status');body.append(input,message,rows);
    function filter(){
      const result=picker.index.results(input.value,plan.plans,undefined,mode);
      message.textContent=result.length?'找到 '+result.length+' 项，点开可看来源和图版':'没有匹配结果，试试书家或帖名。';
      rows.replaceChildren();
      for(const {book:b} of result){
        const entry=node('details',null,'sourceEntry'),summary=node('summary'),p=node('p');
        const name=b.real?b.artist+' · '+b.script+'《'+b.name+'》'+(b.personal?' · 自录':''):b.name+' · 整篇字库';
        summary.append(picker.strip(picker.index.specimen(b,input.value,2)),node('span',name+' · '+b.rows.length.toLocaleString('zh-CN')+' 例'));
        if(b.url!==b.scan)p.append(link(b.url,b.real?'藏品与著录 ↗':'字库项目 ↗'),'　　 ');
        if(b.scan)p.append(link(b.scan,b.real?'图版 ↗':'收录目录 ↗'));
        else p.append(node('small','自录字帖 · '+b.pageCount+' 页 · 书家与书体由导入者填写'));
        if(b.real&&!b.personal&&b.licence?.includes('creativecommons.org/licenses/by/4.0'))
          p.append('　　 ',link(b.licence,'CC BY 4.0 ↗'));
        entry.append(summary,node('p',b.credit+(b.personal?'':b.note||'')),p);
        rows.append(entry);
      }
    }
    input.oninput=filter;filter();
    body.append(node('h3','取字与重排'),node('p','按原行分字、去纸色与朱印，保留墨迹轮廓并等比缩放。原行连续的字沿用原有位置。跨行按墨迹边缘与重心留白。钤印、缺笔、异体和连笔处可能有误，可点字对照。'),
      node('p','国立故宫博物院图版注明作者和出处，按 CC BY 4.0 使用。导出图内写入来源元数据，转载建议随附出处清单。'));
    if(lib.books.some(b=>!b.real)){
      const p=node('p');
      p.append(link('https://github.com/zhuojg/chinese-calligraphy-dataset','Chinese Calligraphy Dataset'),
        '　',link('https://github.com/neil-zt/calligraphy-community','calligraphy-community'));
      body.append(node('h3','整篇字库'),node('p',lib.styles.map(b=>b.name).join('、')+'均沿用原库标签。单字无法核定原帖，不能据此认定为书家真迹。默认只在主帖列表中整篇选用。勾选「用同体字库补缺」后，才会用一款同体字库补原帖仍缺的字。'),p);
    }
    const license=node('details');license.append(node('summary','查看许可与第三方声明'),$('license').content.cloneNode(true));
    const p=node('p');p.append('繁简索引据 ',link('https://github.com/nk2028/opencc-data','OpenCC 字典数据'),' 整理。取字时按上下文处理部分一简多繁字。');
    body.append(node('h3','字形索引'),p,node('p','本地 PDF 读取使用 Mozilla PDF.js 6.5.438。'),license);
  }
  function list(){
    if(!flush())return;const body=open('逐字出处');
    const b=plan.main;
    if(geometry.art?.layers.length)body.append(node('p','以下为正文。款印的逐字出处随「导出作品 → 出处清单」一并保存。'));
    body.append(node('p',(b?(b.real?'主帖 '+b.artist+' · '+b.script:b.name+' · 字库')+'。':'')+'按原文次序排列。选一行即可看图或换字。'));
    for(const t of plan.tokens){
      const {g}=t;
      const row=button(null,()=>{dialog.close();choose(t.index)},'originRow');
      row.append(node('strong',t.ch));
      if(g)row.append(picture(g));
      row.append(node('span',g?(g.real?(t.kind==='peer'?g.book.artist+' ':'')+'《'+g.book.name+'》 '+g.ch:g.book.name+' · 字库'):'留白'),
        node('small',g?.real?'图 '+g.src[0]+' · 列 '+g.src[1]+(t.kind==='peer'?' · 同体借字':t.sameAlbum?' · 同册':'')+(t.linked?' · 原连排':''):sourceName(t)));
      body.append(row);
    }
  }
  function save(name,blob){
    const url=URL.createObjectURL(blob),a=node('a');
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  const svgBlob=xml=>new Blob([xml],{type:'image/svg+xml;charset=utf-8'});
  async function saveGlyph(){
    const g=plan.tokens[selected]?.g;
    if(!g)return;
    try{
      const ink=await renderer.outline(g);
      save('集字-'+(g.form||g.ch)+'.svg',svgBlob(J.glyphSVG(g,ink)));
    }catch(e){
      $('error').textContent='单字导出失败。'+e.message;$('error').hidden=false;
    }
  }
  function exporting(){
    if(!flush())return;
    const held=plan,layout=geometry;
    const body=open('导出作品'),s=plan.stats;
    const stem='集字-'+plan.tokens.map(t=>t.ch).filter(c=>/^\p{Script=Han}$/u.test(c)).slice(0,12).join('');
    const scale=Math.min(4,12600/geometry.w,12600/geometry.h,Math.sqrt(36e6/geometry.w/geometry.h));
    body.append(node('p','「矢量 SVG」为透明底，正文逐字可编辑，按列分组。'),
      node('p','PNG 由矢量轮廓生成，'+Math.ceil(geometry.w*scale)+' × '+Math.ceil(geometry.h*scale)+' 像素。所有格式均不含行轴、选框和缺字提示。'));
    if(!$('vector').checked)body.append(node('p','当前在对照原字图。导出将使用矢量轮廓。'));
    if(layout.art){
      const {cm,layers,problems}=layout.art;
      if(cm)body.append(node('p','成品尺寸 '+cm.join(' × ')+' 厘米。SVG 按实际尺寸保存。'));
      if(layers.length)body.append(node('p','已排入的款印随正文导出，取字出处见清单。'));
      if(problems.length)body.append(node('p',problems.join('　'),'missing'));
    }
    if(s.peer)body.append(node('p',s.peer+' 字来自其他书家的'+held.main.script+'原帖。可一并保存「逐字出处」核对。'));
    if(s.style)body.append(node('p','其中 '+s.style+' 字来自'+(held.supplement||held.main).name+'字库，未核定原帖。','missing'));
    if(s.missing)body.append(node('p','有 '+s.missing+' 处缺字，导出时保留空位。可返回修改取字范围。','missing'));
    const row=node('div',null,'buttonRow'),status=node('p','');
    async function output(type){
      const all=row.querySelectorAll('button');all.forEach(b=>b.disabled=true);
      try{
        status.textContent='正在准备图像…';
        if(type==='svg'||type==='paperSVG'){
          const paths=await renderer.outlines(layout);
          const covered=type==='paperSVG';
          save(stem+(covered?'-纸本':'')+'.svg',svgBlob(J.sheetSVG(held,layout,paths,{paper:covered?paper:'clear'})));
          status.textContent=covered?'已生成带纸色的 SVG。':'已生成透明 SVG，可在矢量编辑器中逐字调整。';
          return;
        }
        const c=await renderer.draw(layout,{scale:4,paper:type,vector:true});
        const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
        if(!blob)throw Error('图像未能生成');
        const bytes=J.creditPNG(new Uint8Array(await blob.arrayBuffer()),'矢量描摹。'+J.attribution(held)+J.layerCredit(layout));
        save(stem+(type==='clear'?'-透明':'')+'.png',new Blob([bytes],{type:'image/png'}));
        status.textContent='已生成 PNG。浏览器将保存到下载目录。';
      }catch(e){status.textContent='导出失败。'+e.message}
      finally{all.forEach(b=>b.disabled=false)}
    }
    if(s.missing<plan.tokens.length){
      row.append(button('矢量 SVG',()=>output('svg'),'accent'));
      if(paper!=='clear'&&(layout.art||paper.startsWith('#')))row.append(button('纸本 SVG',()=>output('paperSVG'),'outline'));
      if(paper!=='clear')row.append(button('纸本 PNG',()=>output(paper),'outline'));
      row.append(button('透明 PNG',()=>output('clear'),'outline'));
    }
    row.append(button('出处清单',()=>{
      const data={...J.evidence(held,layout),paperColor:paper};
      save(stem+'-出处.json',new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}));
      status.textContent='已生成逐字出处与图版坐标。';
    },'outline'));
    body.append(row,status);
  }
  function clearPrior(){
    prior=null;$('restoreText').hidden=true;
  }
  function chooseSample(text,options){
    if(!prior)prior={text:txt.value,options:config(),edits,mag};
    $('restoreText').hidden=false;
    txt.value=text;picker.setSource(options.book,options);update(true);showPreview();
  }
  function refreshBooks(changedKey){
    const before=config();
    if(changedKey){
      renderer.clear();
      if(prior?.options.book===changedKey)clearPrior();
    }
    const current=lib.books.some(b=>b.key===before.book)?before.book:'auto';
    picker.refreshCatalog(current,current===before.book?before:{});
    update(true,!changedKey||before.book!==changedKey);
  }
  function bind(){
    for(let n=1;n<=28;n++)$('limit').append(opt(n,n+' 字'));
    picker=J.picker(lib,{$,node,button,picture,opt,open,dialog,config,chooseSample,showPreview,update,flush,txt});
    importer=J.importer({$,node,button,opt,save,lib,index:()=>picker.index,
      choose:key=>{picker.setSource(key,{});update(true);showPreview()},
      trial:chooseSample,strip:picker.strip,changed:refreshBooks,
      backToText:({ch},book,temporary)=>{
        const word=plan.tokens.find(t=>t.ch===ch);
        const filled=word?.g?.real;
        const note=filled?'已返回原句，「'+ch+'」已有原帖字形。':'已收入书架。请核对「'+ch+'」的书体、署名和取字范围。';
        studio.message(note+(temporary?'本次临时导入，请导出字帖备份。':''),7000);
        if(word)choose(word.index);
      }});
    studio=J.studio({$,node,button,picture,press,open,dialog,save,lib,renderer,read,apply,flush,
      view:()=>({typing,tooLong,plan,geometry,selected,edits}),choose,update,leave,detail,adorn,
      showPreview,importFor:target=>importer.open(target)});
    const logoBook=lib.works.find(b=>b.ids.has('集')&&b.ids.has('字'));
    const logo=['集','字'].map(ch=>lib.lookup.get(ch)?.find(g=>g.book===logoBook));
    if(logo.every(Boolean))$('logo').replaceChildren(...logo.map(picture));
    txt.addEventListener('input',schedule);
    txt.addEventListener('compositionstart',()=>{typing=true;clearTimeout(timer);timer=0});
    txt.addEventListener('compositionend',()=>{typing=false;schedule()});
    $('restoreText').onclick=()=>{
      if(!prior)return;
      const old=prior;clearPrior();
      $('preferMi').checked=old.options.preferMi;picker.setSource(old.options.book,old.options);
      strategy=old.options.strategy;edition=old.options.edition;
      txt.value=old.text;edits=old.edits;mode=old.options.mode;$('useStyles').checked=old.options.useStyles;
      for(const b of document.querySelectorAll('[data-mode]'))press(b,b.dataset.mode===mode);
      selected=-1;showTools();mag=old.mag;update();showPreview();
    };
    txt.addEventListener('input',clearPrior);
    $('clear').onclick=()=>{clearPrior();txt.value='';update(true);txt.focus()};
    for(const id of ['breaks','limit'])$(id).onchange=()=>{flush();mag=1;update()};
    $('manner').onchange=()=>{flush();render()};
    $('rhythm').onchange=()=>{flush();sliders();render()};
    $('center').onchange=$('vector').onchange=()=>{flush();render()};
    $('saveGlyph').onclick=saveGlyph;
    $('useStyles').onchange=()=>update(true,true);
    for(const el of document.querySelectorAll('[data-mode]'))el.onclick=()=>{
      if(mode===el.dataset.mode)return;mode=el.dataset.mode;$('useStyles').checked=false;
      for(const b of document.querySelectorAll('[data-mode]'))press(b,b===el);
      update(true);
    };
    for(const el of document.querySelectorAll('[data-paper]'))el.onclick=()=>{
      flush();paper=el.dataset.paper;for(const b of document.querySelectorAll('[data-paper]'))press(b,el===b);render();
    };
    for(const id of ['tracking','gutter','margin'])$(id).oninput=()=>{flush();sliders();render()};
    for(const id of ['size','moveX','moveY'])$(id).oninput=()=>{
      if(selected<0)return;
      edits[selected]={...edits[selected],size:+$('size').value/100,x:+$('moveX').value,y:+$('moveY').value};
      sliders();render();
    };
    $('reset').onclick=()=>{
      $('limit').value=0;$('tracking').value=0;$('gutter').value=134;$('margin').value=73;
      $('rhythm').checked=true;$('center').checked=false;$('vector').checked=true;$('breaks').value='phrase';guide=false;
      $('manner').value='natural';edition=0;design=J.design();edits={};
      press($('guide'),false);paper='rice';
      for(const b of document.querySelectorAll('[data-paper]'))press(b,b.dataset.paper===paper);
      sliders();update(true);
    };
    $('unlock').onclick=()=>{delete edits[selected];update()};
    $('back').onclick=leave;
    $('prev').onclick=()=>choose(selected-1);$('next').onclick=()=>choose(selected+1);
    $('guide').onclick=()=>{flush();guide=!guide;press($('guide'),guide);render()};
    $('zoom').onclick=$('fit').onclick=()=>zoom(1);
    $('more').onclick=()=>zoom(mag*1.25);$('less').onclick=()=>zoom(mag/1.25);
    $('hits').onclick=e=>{
      if(e.target!==$('hits'))return;
      const rect=sheet.getBoundingClientRect();
      const i=J.hit(geometry,(e.clientX-rect.left)*geometry.w/rect.width,(e.clientY-rect.top)*geometry.h/rect.height);
      if(i>=0)choose(i);else leave();
    };
    $('sources').onclick=sources;$('export').onclick=exporting;$('showList').onclick=list;
    $('close').onclick=()=>dialog.close();
    document.addEventListener('keydown',e=>{
      if(dialog.open||$('importDialog').open||e.target.matches('textarea,input,select'))return;
      if(e.key==='Escape')leave();
      if(selected<0)return;
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();choose(selected+(e.key==='ArrowUp'?-1:1))}
    });
    if(window.ResizeObserver)new ResizeObserver(()=>requestAnimationFrame(()=>sizeSheet())).observe(pane);
    window.addEventListener('resize',()=>{sizeSheet();if(selected>=0)detail()});
    sliders();
  }
  try{
    const data=JSON.parse($('catalog').textContent);$('catalog').remove();
    lib=J.library(data);bind();update(true);
  }catch(e){fail(e)}
})(globalThis.Jizi);
