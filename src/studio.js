'use strict';
(function(J){
  const titles={auto:'米芾优先',single:'同帖优先',flow:'行气优先'};
  const notes={
    free:'依题字定纸幅，尺寸留空时随文伸缩。',square:'方幅居中，按句意分列。',strip:'纵向长列，手动换行仍另起一列。',
    fan:'沿扇骨自右向左。字数多时可增加每列字数。',couplet:'上联在右，下联在左。换行指定上下联，尺寸为两联合计。',scroll:'短列横向铺开，自右向左展读。'
  };
  const ids=['sign','lead','name','leisure','leadCut','nameCut','leisureCut','signScript','mat','sealColor'];
  const sliders=['frame','signSize','sealSize'];
  function studio(ui){
    const {$,node,button,picture,press,open,dialog,save,lib,renderer,read,apply,flush,view,choose,update}=ui;
    const field=k=>$(k==='mat'?'matColor':k);
    let cache;
    try{cache=window.localStorage}catch{/* The page can still work without local storage. */}
    const journal=J.journal(cache);
    let panel=false,feedbackTimer,gapTimer,lastInput='',when=0,pendingPlan,preview=0;
    const today=timestamp=>new Date(timestamp).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',
      year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
    const message=(text,ms=4500)=>{
      clearTimeout(feedbackTimer);
      const area=$('feedback');area.hidden=!text;area.textContent=text;
      if(text&&ms)feedbackTimer=setTimeout(()=>{area.hidden=true},ms);
    };
    const clearChoice=()=>{lastInput='';when=0};
    document.addEventListener('input',event=>{
      const el=event.target;
      if(!el.closest('.tools'))return;
      lastInput=el.id;when=Date.now();
    },true);
    document.addEventListener('click',e=>{if(e.target.closest('button'))clearChoice()},true);
    const stored=()=>journal.blocked?'存储数据异常，旧记录保留。请下载可编辑稿。':
      journal.persisted?'草稿自动保存在本机。更换文件或浏览器前请导出。':'当前只能在本页暂存。请下载可编辑稿，刷新前注意备份。';
    function toolbar(){
      $('undo').disabled=!journal.back;$('redo').disabled=!journal.forward;
      $('resumeLine').hidden=!journal.pending||!journal.draft;
      $('folio').title=stored();
    }
    function collect(){
      clearTimeout(gapTimer);
      if(pendingPlan){journal.track(pendingPlan);pendingPlan=null}
    }
    function reflect(plan,layout){
      const state=read();
      const changed=journal.record(state,Date.now()-when<420?lastInput:'');
      if(changed){
        toolbar();
        if(journal.back){
          if(journal.pending)message('作品夹已满。请先下载当前稿件或移除旧版本。');
          if(!journal.persisted)message(stored());
          clearTimeout(gapTimer);pendingPlan=plan;gapTimer=setTimeout(collect,1150);
        }
      }
      const active=state.options.strategy!=='auto';
      $('chosenScheme').hidden=!active;
      if(active){
        $('miChoice').hidden=true;
        $('chosenScheme').textContent=titles[state.options.strategy]+' ×';
      }
      const collection=plan.mode==='collection';
      $('compare').disabled=!plan.tokens.length||collection;
      $('compare').title=collection?'整篇字库只有一款来源，改选原帖后可比较三稿。':'在当前书体下比较三种自动取帖结果';
      const locked=plan.tokens.filter(t=>state.edits[t.index]?.locked).length;
      $('remix').disabled=!plan.tokens.length||!plan.tokens.some(t=>!state.edits[t.index]?.locked&&t.allowed.length>1);
      $('remix').title=(locked?'已锁定 '+locked+' 字，':'')+'保留原行，重选其余字形';
      $('artNote').textContent='';
      if(layout.art){
        const {layers,problems,cm}=layout.art;
        const parts=layers.map(l=>{
          const p=l.plan;
          return ({lead:'引首',sign:'款',leisure:'闲章',name:'姓名'})[l.key]+' · '+p.main.script+
            (p.stats.style?'（含字库）':'');
        });
        if(cm)parts.unshift(cm.join(' × ')+' 厘米');
        $('artNote').textContent=[...problems,...parts].join('　');
        $('artNote').classList.toggle('warn',!!problems.length);
        if(problems.length&&!panel)$('note').append(node('span','　'+problems.join('　'),'warn'));
      }
    }
    function showTab(toPaper=false){
      panel=toPaper;
      $('mainTools').hidden=panel;$('paperTray').hidden=!panel;
      press($('composeTab'),!panel);press($('paperTab'),panel);
      if(panel)syncDesign(read());
    }
    function switchTab(toPaper){
      flush();ui.leave();showTab(toPaper);
      document.querySelector('.tools').scrollTop=0;
    }
    function syncDesign(state){
      const d=state.design;
      const scripts=new Set(Array.from($('script').options,o=>o.value));
      scripts.delete('auto');
      if(d.signScript!=='same')scripts.add(d.signScript);
      const same=node('option','随正文');same.value='same';
      $('signScript').replaceChildren(same,...Array.from(scripts,s=>node('option',s)));
      for(const id of ids)field(id).value=d[id];
      $('signFill').checked=d.signFill;$('additionsFill').hidden=!lib.styles.length;
      $('paperW').value=d.width||'';$('paperH').value=d.height||'';
      $('paperTint').value=J.paperColor(state.paper)||'#f8f2df';
      for(const k of sliders){
        const el=$(k);el.value=d[k];el.nextElementSibling.textContent=d[k]?d[k]+'%':'无';
        el.style.setProperty('--portion',(100*(el.value-el.min)/(el.max-el.min))+'%');
      }
      for(const b of $('formats').children)press(b,b.dataset.format===d.format);
      $('formatHint').textContent=notes[d.format];
    }
    function artChange(patch={},paper){
      const state=read();state.design=J.design({...state.design,...patch});
      if(paper)state.paper=paper;
      ui.adorn(state);
      const active=document.activeElement;
      if(active?.closest('#paperTray')&&(active.type==='text'||active.type==='number')){
        // Keep the input method's range and intermediate decimal value.
        return;
      }
      syncDesign(state);
    }
    function bindPaper(){
      $('paperTab').onclick=()=>switchTab(true);
      $('composeTab').onclick=()=>switchTab(false);
      for(const b of $('formats').children)b.onclick=()=>{
        const format=b.dataset.format,[,width,height]=J.formats[format];
        artChange({format,width,height});syncDesign(read());
      };
      $('paperReset').onclick=()=>{artChange(J.design(),'rice');syncDesign(read())};
      for(const [id,k] of [['paperW','width'],['paperH','height']]){
        const el=$(id);
        el.onchange=()=>{
          const number=el.value?J.clamp(+el.value,3,300):0;
          artChange({[k]:number});syncDesign(read());
        };
      }
      for(const id of ids.concat(sliders)){
        const el=field(id);
        el[el.tagName==='SELECT'?'onchange':'oninput']=e=>{
          if(e.isComposing)return;
          artChange({[id]:el.type==='range'?+el.value:el.value});
        };
        if(el.type==='text')el.oncompositionend=()=>artChange({[id]:el.value});
      }
      $('signFill').onchange=()=>artChange({signFill:$('signFill').checked});
      $('paperTint').oninput=()=>artChange({},$('paperTint').value);
      $('coupletRed').onclick=()=>artChange({},'#c95640');
      $('paperPlain').onclick=()=>artChange({},'rice');
      $('tryArt').onclick=()=>{
        const d=read().design;
        artChange({sign:d.sign||'山水清音',lead:d.lead||'清風',name:d.name||'山水',leisure:d.leisure||'自在'});
        syncDesign(read());
      };
    }
    function restore(state,history=false){
      const next=J.workState(state);
      if(next.options.book!=='auto'&&!lib.books.some(b=>b.key===next.options.book))throw Error('此稿使用的字帖尚未导入，请先恢复原字帖。');
      const absent=Object.values(next.edits).filter(e=>e.id&&!lib.byId.has(e.id));
      if(absent.length)throw Error('此稿有 '+absent.length+' 个选字不在当前字库，请先恢复对应字帖。');
      clearChoice();
      apply(next,history);syncDesign(next);toolbar();
    }
    function stepping(delta){
      if(view().typing||dialog.open||$('importDialog').open)return;
      flush();
      const value=journal.move(delta);
      if(value)try{restore(value,true)}catch(e){journal.move(-delta);message(e.message)}
    }
    function resume(){
      if(!journal.draft)return;
      try{
        restore(journal.draft.work);journal.acceptDraft();toolbar();
        if(dialog.open)dialog.close();message('已恢复本机草稿。');
      }catch(e){message(e.message);if(dialog.open)dialog.close()}
    }
    function previewCanvas(work,box,taskId){
      const p=J.compose(lib,work.text,work.options,work.edits);
      const geom=J.paperLayout(lib,p,work.options,work.edits,work.design);
      const scale=Math.min(2.5,790/geom.w,760/geom.h);
      renderer.draw(geom,{scale,paper:work.paper,vector:true,proof:true}).then(canvas=>{
        if(taskId!==preview||!box.isConnected)return;
        canvas.setAttribute('aria-hidden','true');box.replaceChildren(canvas);
      }).catch(()=>{if(box.isConnected)box.textContent='暂时无法预览，请检查字帖。'});
      return p;
    }
    function detailLine(p){
      const {stats:s,main}=p;
      return (main?main.artist+'《'+main.name+'》':'无合用主帖')+' · '+(main?.script||'')+
        '\n本帖 '+s.primary+' / '+p.tokens.length+'　原连排 '+s.links+' 处　'+(s.missing?'缺 '+s.missing+' 字':'已齐')+
        (s.style?'　字库 '+s.style+' 字':'');
    }
    function compare(entries,strategies=false){
      const panel=open(strategies?'三稿对照':'版本对照'),id=++preview;
      dialog.classList.add('wideFolio');
      const msg=node('p',strategies?'同一题字、同一书体。保留手选书家和取字范围，采用后替换原主帖。':'选择一稿继续编辑，已保存的版本仍然保留。','hint');
      const deck=node('div',null,'proofDeck');panel.append(msg,deck);
      const choices=new Map();
      for(const {label,work,blurb} of entries){
        const card=node('article',null,'proofPage');
        const sheet=node('div','排字中…','miniSheet');
        const p=previewCanvas(work,sheet,id);
        const used=JSON.stringify(p.tokens.map(t=>t.g?.id));
        const conflict=Object.entries(work.edits).some(([n,e])=>e.locked&&e.id!==p.tokens[n]?.g?.id);
        const use=button('采用此稿',()=>{
          try{restore(work);dialog.close();ui.showPreview()}
          catch(e){msg.textContent=e.message}
        },'outline');
        const same=strategies?choices.get(used):null;
        if(!same)choices.set(used,label);
        use.disabled=conflict||!p.main||p.stats.missing===p.tokens.length;
        if(conflict)use.textContent='与锁定字冲突';
        const info=node('div',detailLine(p),'proofCounts');
        const heading=node('h3',label);
        if(strategies&&same)heading.append(node('small','与'+same+'同稿'));
        card.append(heading,node('small',blurb,'hint'),sheet,info,use);
        deck.append(card);
      }
    }
    function three(){
      if(!flush())return;
      const {plan}=view(),base=J.workState(read());
      const script=plan.main?.script||base.options.script;
      const entries=[['auto','先取米芾原字，条件相同时选《蜀素帖》'],['single','在可写齐的范围内尽量取自同一帖'],['flow','优先保留同一原行连续的字组']].map(([strategy,blurb])=>{
        const w=cloneWork(base);
        w.options={...w.options,book:'auto',strategy,preferMi:strategy==='auto',script,edition:0};
        const canUseMi=lib.works.some(b=>b.artist==='米芾'&&b.script===script);
        const label=strategy==='auto'?w.options.artist!=='auto'&&w.options.artist!=='米芾'?'书家优先':canUseMi?'米芾优先':'自动择帖':titles[strategy];
        if(label==='自动择帖')blurb='当前书体无米芾原帖，按书家覆盖和原行择帖';
        if(label==='书家优先')blurb='只在已选书家内比较，保留主帖书家限制';
        return {work:w,label,blurb};
      });
      compare(entries,true);
    }
    const cloneWork=work=>J.workState(work);
    function reroll(){
      if(!flush())return;
      const {plan}=view(),work=J.workState(read());
      for(const e of Object.values(work.edits))if(!e.locked)delete e.id;
      let winner=null,best=-1;
      for(let n=0;n<8;n++){
        work.options.edition=work.options.edition%10000000+1;
        const p=J.compose(lib,work.text,work.options,work.edits);
        const changed=p.tokens.filter((t,i)=>t.g?.id!==plan.tokens[i].g?.id).length;
        if(changed&&p.stats.links>=plan.stats.links&&changed>best){
          winner=J.workState(work);best=changed;
        }
        if(best>=Math.min(8,plan.tokens.length/3))break;
      }
      if(winner){restore(winner);message('已换 '+best+' 个字形，锁定字保留。')}
      else message('按当前范围和原行关系，没有其他合适写法。');
    }
    function focusGlyph(i,g){
      if(!g)return;
      const {edits,plan}=view();
      if(!plan.tokens[i].allowed.some(x=>x.id===g.id))return;
      edits[i]={...edits[i],id:g.id};update();
    }
    async function nearby(plan,index){
      const {before,token,after}=J.matching.context(plan,index);
      const stale=()=>view().plan!==plan||view().selected!==index;
      const box=$('recommendations'),hint=$('matchHint');
      box.replaceChildren();hint.textContent='';
      $('nearby').hidden=true;
      if(!token?.g)return;
      const opts={favorites:journal.favorites,excludeCurrent:true};
      const results=await J.matching.sample(plan,index,renderer,undefined,stale,opts);
      if(stale()||!results?.length)return;
      $('nearby').hidden=false;
      const buttons=[];
      for(const {g,reason} of results){
        const b=button(null,()=>focusGlyph(index,g),'contextGlyph');
        const label=g.book.artist+' · '+g.book.name+' · '+reason;
        b.setAttribute('aria-label',label);b.title=label;b.dataset.key=g.id;
        const explain=()=>{hint.textContent=label};
        b.onfocus=explain;b.onmouseenter=explain;
        const col=[before,token,after].filter(Boolean).map(t=>({...t,g:t===token?g:t.g}));
        for(const [j,t] of col.entries())t.linked=!t.gap&&J.follows(col[j-1]?.g,t.g);
        const geom=J.layout({...plan,columns:[col],tokens:col},{...read().options,margin:35});
        const row=geom.items.find(p=>p.t.index===index);
        for(const p of geom.items)if(p!==row)p.opacity*=.42;
        const under=node('span',g.book.artist||'自录');
        const previewBox=node('span',null,'contextInk');
        b.append(previewBox,under);box.append(b);
        buttons.push((async()=>{
          const cv=await renderer.draw(geom,{scale:Math.min(1.5,144/geom.w,304/geom.h),paper:'clear',vector:true});
          if(stale()||!b.isConnected)return;
          cv.setAttribute('aria-hidden','true');previewBox.append(cv);
        })());
      }
      hint.textContent=results[0].g.book.name+' · '+results[0].reason;
      await Promise.all(buttons);
    }
    function detail(){
      panel=false;$('paperTray').hidden=true;press($('composeTab'),true);press($('paperTab'),false);
      const {selected:i,plan,edits}=view(),t=plan.tokens[i],g=t?.g;
      $('pickTools').hidden=!g;
      const locked=!!edits[i]?.locked;
      const starred=g&&journal.favorites.includes(g.id);
      press($('lockGlyph'),locked);$('lockGlyph').textContent=locked?'解除锁定':'锁定此字';
      press($('starGlyph'),!!starred);$('starGlyph').textContent=starred?'取消收藏':'收藏字形';
      $('lockGlyph').onclick=()=>{
        if(!g)return;
        edits[i]={...edits[i],id:g.id,locked:!locked};update();
        message(locked?'已解除锁定。':'再排一稿时将保留「'+t.ch+'」。');
      };
      $('starGlyph').onclick=()=>{
        try{journal.favorite(g.id);ui.detail();if(!journal.persisted)message(stored())}
        catch(e){message(e.message)}
      };
      nearby(plan,i).catch(()=>{if(view().selected===i)message('上下文预览暂不可用，仍可从字例列表换字。')});
      if(!g){
        const aid=button('按此字补录原帖',()=>ui.importFor({ch:t.ch,script:plan.main?.script||''}),'link');
        $('origin').append(aid);
      }
    }
    function download(work){
      const name=Array.from(work.text).filter(c=>/\p{Script=Han}/u.test(c)).slice(0,12).join('')||'未题名';
      save('集字-'+name+'.jizi-work.json',new Blob([JSON.stringify(J.packWork(work),null,2)],{type:'application/json;charset=utf-8'}));
    }
    function versions(body){
      const info=node('p',stored(),'hint');
      const line=node('div',null,'saveVersion');
      const label=node('input');label.maxLength=36;label.placeholder='版本名称，可留空';
      label.setAttribute('aria-label','版本名称');
      const record=button('保存此稿',()=>{
        try{
          journal.save(label.value||read().text.replace(/\s/g,'').slice(0,15),read());
          folio('versions');
        }catch(e){info.textContent=e.message}
      },'accent');
      record.disabled=!view().plan.tokens.length||view().tooLong;
      line.append(label,record);
      const file=node('input');file.type='file';file.accept='.json,.jizi-work.json';file.hidden=true;file.id='folioFile';
      file.onchange=async()=>{
        try{
          const f=file.files[0];if(!f)return;
          if(f.size>2000000)throw Error('可编辑稿不能超过 2 MB。');
          const work=J.unpackWork(JSON.parse(await f.text()));
          restore(work);dialog.close();message('已打开可编辑稿。');
        }catch(e){info.textContent=e instanceof SyntaxError?'不能读取此稿件，请检查 JSON 内容。':e.message}
        finally{file.value=''}
      };
      const actions=node('div',null,'row fileActions');
      const exportCurrent=button('下载可编辑稿',()=>download(read()),'link');
      exportCurrent.disabled=!!view().tooLong;
      actions.append(exportCurrent,button('打开本地稿件',()=>file.click(),'link'),file);
      body.append(line,actions,info);
      if(journal.draft){
        const row=node('div',null,'savedRow');
        const caption=node('div');
        caption.append(node('strong',journal.pending?'上次草稿':'当前草稿'),node('small',today(journal.draft.date)));
        row.append(caption,button('恢复',resume,'quiet'),
          button('下载',()=>download(journal.draft.work),'quiet'),
          confirmButton('清除',()=>{journal.clearDraft();toolbar();folio('versions')}));
        body.append(row);
      }
      const stack=node('div'),names=journal.versions;
      if(!names.length){body.append(node('p','保存一稿后，就能和当前作品并排比较。','hint'));return}
      const choice=new Set(),bar=node('div',null,'line savedTools');
      const now=read();
      const compareButton=button('与当前稿对照',()=>{
        const entries=[{label:'当前稿',work:now,blurb:'本页的排字'}];
        for(const i of choice)entries.push({label:names[i].title,work:names[i].work,blurb:today(names[i].date)});
        compare(entries);
      },'outline');
      compareButton.disabled=true;
      bar.append(node('span','已存 '+names.length+' 稿 · 最多选两稿','hint'),compareButton);
      body.append(bar,stack);
      for(const [i,version] of names.entries()){
        const row=node('div',null,'savedRow'),caption=node('label');
        const pick=node('input'),name=node('span');pick.type='checkbox';
        pick.onchange=()=>{
          if(pick.checked&&choice.size>=2){pick.checked=false;info.textContent='最多选择两份存稿。';return}
          if(pick.checked)choice.add(i);else choice.delete(i);
          compareButton.disabled=!choice.size||!!view().tooLong;
        };
        name.append(node('strong',version.title),node('small',today(version.date)+' · '+J.formats[version.work.design.format][0]));
        caption.append(pick,name);row.append(caption,button('打开',()=>{
          try{restore(version.work);dialog.close()}catch(e){info.textContent=e.message}
        },'quiet'),button('下载',()=>download(version.work),'quiet'),confirmButton('移除',()=>{
          journal.remove(i);folio('versions');
        }));
        stack.append(row);
      }
    }
    function confirmButton(title,action){
      const b=button(title,()=>{
        if(b.dataset.ready){action();return}
        b.textContent='确认'+title;b.dataset.ready='1';
        setTimeout(()=>{b.textContent=title;delete b.dataset.ready},3500);
      },'quiet');
      return b;
    }
    function favorites(body){
      const bar=node('div',null,'line'),list=node('div',null,'libraryRows');
      const note=node('p',journal.favorites.length?'可对当前选中的同字换形，取字范围和书体不变。':'点正文中的字，再点「收藏字形」。','hint');
      const field=node('input');field.type='search';field.className='librarySearch';field.placeholder='按字、书家或帖名找收藏';field.setAttribute('aria-label',field.placeholder);
      bar.append(field);body.append(note,bar,list);
      const {selected,plan}=view();
      function redraw(){
        list.replaceChildren();
        for(const id of journal.favorites){
          const g=lib.byId.get(id),title=g?[g.ch,g.book.artist,g.book.name,g.book.script].join(' · '):'原字帖未载入';
          if(field.value&&!title.includes(field.value.trim()))continue;
          const row=node('div',null,'savedRow favRow');
          if(g)row.append(picture(g));
          row.append(node('span',title));
          if(g&&plan.tokens[selected]?.allowed.some(a=>a.id===g.id)){
            row.append(button('用此字',()=>{dialog.close();focusGlyph(selected,g)},'outline'));
          }else if(g)row.append(button('看字',()=>{
            const w=read();
            const work=J.workState({...w,text:g.ch,options:{...w.options,artist:'auto',script:g.book.script,book:g.book.key},
              edits:{0:{id:g.id,locked:true}},design:J.design()});
            restore(work);dialog.close();choose(0);
          },'quiet'));
          row.append(button('取消收藏',()=>{
            journal.favorite(id);
            if(selected>=0&&plan.tokens[selected]?.g?.id===id)ui.detail();
            if(!journal.favorites.length)note.textContent='点正文中的字，再点「收藏字形」。';
            if(!journal.persisted)note.textContent=stored();
            redraw();
          },'quiet'));list.append(row);
        }
      }
      field.oninput=redraw;redraw();
    }
    function missing(body){
      collect();
      const {plan}=view(),script=plan.main?.script;
      const inbox=journal.gaps.map(e=>({...e})),now=plan.tokens.filter(t=>!t.g||t.kind==='style');
      if(plan.mode!=='collection'){
        for(const {ch} of now){
          const old=inbox.find(m=>m.ch===ch&&m.script===script);
          if(old)old.here=(old.here||0)+1;
          else inbox.push({script,ch,count:0,here:1});
        }
      }
      inbox.sort((a,b)=>Number(!!b.here)-Number(!!a.here)||b.count-a.count);
      body.append(node('p','同书体补字时统计缺少的原帖字，包含已用字库补齐的字。每次打开页面，同一句在同一书体下只计一次，重复字按位置计。','hint'));
      if(!inbox.length){body.append(node('p','尚无缺字。切换书体或输入新句时会继续检查。'));return}
      const actions=node('div',null,'line');
      actions.append(button('导出补帖清单',()=>{
        const list=inbox.map(({script,ch,count,here})=>[script,ch,count,here||0].join('　')).join('\n');
        save('集字-补帖清单.txt',new Blob(['书体　字　累计　本篇\n'+list+'\n'],{type:'text/plain;charset=utf-8'}));
      },'link'),confirmButton('清空统计',()=>{journal.clearGaps();folio('missing')}));
      body.append(actions);
      const list=node('div',null,'libraryRows');
      function draw(offset){
        const slice=inbox.slice(offset,offset+36);
        for(const entry of slice){
          const {ch,script,count,here}=entry;
          const rows=lib.lookup.get(lib.simple(ch))||[];
          const sources=rows.filter(g=>g.real&&!g.book.isolated);
          const alternatives=[...new Set(sources.map(g=>g.book.script))];
          const titles=alternatives.includes(script)?'已收同体字例，核对字义或取字范围':
            alternatives.length?'另见'+alternatives.join('、'):'原帖暂未收录';
          const row=node('div',null,'savedRow gapRow'),caption=node('div');
          caption.append(node('strong',(script||'当前')+(here?' · 本篇 '+here+' 处':'')+(count?' · 累计 '+count+' 次':'')),node('small',titles));
          row.append(node('b',ch),caption);
          const where=now.find(t=>t.ch===ch);
          if(here&&where)row.append(button('定位',()=>{dialog.close();choose(where.index)},'quiet'));
          row.append(button('补录',()=>{dialog.close();ui.importFor({ch,script})},'outline'));
          list.append(row);
        }
        if(offset+slice.length<inbox.length){
          const next=button('继续查看',()=>{next.remove();draw(offset+slice.length)},'link');list.append(next);
        }
      }
      draw(0);body.append(list);
    }
    function folio(tab='versions'){
      if(view().typing)return;
      flush();collect();
      const body=open('作品夹'),tabs=node('div',null,'seg folioTabs');
      for(const [id,title] of [['versions','作品与草稿'],['favorites','藏字'],['missing','缺字册']]){
        const b=button(title,()=>folio(id));b.dataset.folio=id;press(b,id===tab);tabs.append(b);
      }
      body.append(tabs);
      ({versions,favorites,missing})[tab](body);
    }
    function bind(){
      bindPaper();
      $('compare').onclick=three;$('folio').onclick=()=>folio();
      $('remix').onclick=reroll;$('resume').onclick=resume;
      $('skipResume').onclick=()=>{$('resumeLine').hidden=true};
      $('undo').onclick=()=>stepping(-1);$('redo').onclick=()=>stepping(1);
      $('chosenScheme').onclick=()=>{
        const w=read();w.options.strategy='auto';w.options.preferMi=true;restore(w);
      };
      document.addEventListener('keydown',e=>{
        if(e.isComposing||dialog.open||$('importDialog').open||!(e.metaKey||e.ctrlKey)||e.altKey)return;
        const k=e.key.toLowerCase();
        if(k!=='z'&&k!=='y')return;
        if(e.target.matches('input,textarea,select,[contenteditable]'))return;
        e.preventDefault();stepping(k==='y'||e.shiftKey?1:-1);
      });
      window.addEventListener('pagehide',()=>{if(!view().typing)flush();collect()});
      toolbar();
    }
    bind();
    return {showTab,reflect,detail,message,folio,download,clearChoice,get paper(){return panel}};
  }
  J.studio=studio;
})(globalThis.Jizi);
