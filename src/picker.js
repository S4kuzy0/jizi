'use strict';
(function(J){
  function picker(lib,ui){
    const {$,node,button,picture,opt,open,dialog,config,chooseSample,update,flush}=ui;
    let index=J.catalog(lib);
    const hand=$('hand'),script=$('script'),query=$('query');
    const pane=$('bookPane'),hits=$('bookHits'),toggle=$('toggleBooks');
    const accept=(b,a=hand.value,s=script.value)=>
      (a==='auto'||b.artist===a)&&(s==='auto'||b.script===s);
    let key='auto',plan,composing=false;
    const raw=b=>b.real?'《'+b.name+'》':b.name+'字库';
    const availableKeys=new Set(lib.books.map(b=>b.key));
    const examples=J.examples.map((entry,i)=>({entry,i})).filter(({entry:[,k]})=>!k||k==='auto'||availableKeys.has(k));
    // A short, varied opening selection. Keep the full text index searchable.
    const featured=['江上清风，山间明月。','举酒属客，诵明月之诗。','春暖花开','空山新雨后，天气晚来秋。明月松间照，清泉石上流。','好雨知时节，当春乃发生。','于水一方','春江晚景','千变万化','三月韶华','风花雪月','万物中和',
      '如心如愿','疾风劲草','松风夜雨','阶庭兰玉',
      '上有黄庭，下有关元。','口诀手授','天地玄黄，宇宙洪荒。','天朗气清，惠风和畅。','律吕调阳，云腾致雨。'];
    const priority=s=>{
      const i=featured.indexOf(s.entry[0].split('\n')[0]);
      return i<0?featured.length:i;
    };
    examples.sort((a,b)=>priority(a)-priority(b));
    const baseCount=examples.length,wideCount=examples.filter(s=>s.entry[3]==='script').length;
    function refreshExamples(){
      examples.length=baseCount;
      for(const book of lib.works.filter(b=>b.personal)){
        const text=J.excerpt(book);
        if(text)examples.push({entry:[text,book.key],i:book.key});
      }
    }
    function fillOptions(){
      hand.length=1;script.length=1;
      for(const artist of new Set(lib.books.map(b=>b.artist))){
        const real=lib.works.some(b=>b.artist===artist);
        hand.append(opt(artist,artist+(real?'':' · 字库')));
      }
      for(const style of index.scripts)script.append(opt(style,style));
    }
    fillOptions();
    function refreshCatalog(current,saved){
      index=J.catalog(lib);sampleCache.clear();hits.replaceChildren();
      if(!dialog.open)$('dcontent').replaceChildren();
      fillOptions();refreshExamples();
      const has=(el,value)=>[...el.options].some(o=>o.value===value);
      setSource(current,{
        artist:has(hand,saved?.artist)?saved.artist:'auto',
        script:has(script,saved?.script)?saved.script:'auto'
      });
    }
    function filters(){
      for(const o of Array.from(hand.options).slice(1)){
        const matches=lib.books.filter(b=>accept(b,o.value));
        o.disabled=!matches.length;
        o.textContent=o.value+(matches.length&&!matches.some(b=>b.real)?' · 字库':'');
      }
      for(const o of Array.from(script.options).slice(1)){
        const matches=lib.books.filter(b=>accept(b,hand.value,o.value));
        o.disabled=!matches.length;
        o.textContent=o.value+(matches.length&&!matches.some(b=>b.real)?' · 字库':'');
      }
      const available=lib.books.filter(b=>accept(b));
      if(!available.some(b=>b.key===key))key='auto';
      // Selecting an explicitly marked dictionary-only author or script is a
      // whole-piece choice, independent of the explicit supplement switch.
      if(key==='auto'&&available.length===1&&!available[0].real)key=available[0].key;
    }
    function expand(yes){
      const opening=yes&&pane.hidden;
      pane.hidden=!yes;
      toggle.setAttribute('aria-expanded',String(yes));
      $('selection').setAttribute('aria-expanded',String(yes));
      toggle.setAttribute('aria-label',yes?'收起字帖':'展开字帖');
      $('bookPicker').classList.toggle('expanded',yes);
      $('bookCount').hidden=yes;
      if(yes)drawBooks();
      if(opening&&window.innerWidth<=780)requestAnimationFrame(()=>{
        if(!pane.hidden&&$('bookPicker').getBoundingClientRect().bottom>window.innerHeight)
          $('bookPicker').scrollIntoView?.({block:'center'});
      });
    }
    function setSource(next,options){
      if(options){
        hand.value=options.artist||'auto';
        script.value=options.script||'auto';
      }
      key=next;filters();query.value='';expand(false);
    }
    function selectBook(next){
      setSource(next);update(true);
      $('selection').focus({preventScroll:true});ui.showPreview();
    }
    function reset(){
      setSource('auto',{});update(true);
    }
    function strip(glyphs){
      const s=node('span',null,'inkStrip');s.setAttribute('aria-hidden','true');
      for(const g of glyphs)if(g){
        const img=picture(g);img.loading='lazy';img.decoding='async';s.append(img);
      }
      return s;
    }
    function drawBooks(){
      if(!plan||pane.hidden)return;
      const terms=query.value.trim(),total=plan.tokens.length;
      const rows=index.results(terms,plan.plans,b=>accept(b),config().mode);
      const fragment=document.createDocumentFragment();
      const original=rows.filter(r=>r.book.real).length;
      const own=rows.filter(r=>r.book.personal).length;
      $('bookMatches').textContent=(original-own)+' 件原帖 · '+(own?own+' 件自录 · ':'')+
        (rows.length-original)+' 款字库'+(total&&!own?'　按题字计数':'');
      const pinned=plan.main;
      if(!terms&&key==='auto'&&pinned?.real&&plan.stats.primary){
        const current=rows.findIndex(r=>r.book===pinned);
        if(current>0)rows.unshift(...rows.splice(current,1));
      }
      $('useAuto').disabled=key==='auto';
      let style=false;
      for(const row of rows){
        const {book:b,hit}=row;
        if(!b.real&&!style){
          style=true;
          fragment.append(node('div','整篇字库 · 单字原帖未核定','bookSeparator'));
        }
        const item=button(null,()=>selectBook(b.key),'bookRow');
        item.dataset.key=b.key;
        const isCurrent=b===pinned&&(key===b.key||row.coverage>0);
        item.setAttribute('aria-pressed',String(isCurrent));
        const title=b.real?b.name.replace('致中峰和尚尺牍','中峰尺牍'):b.name;
        const detail=node('span',null,'bookText');
        detail.append(node('strong',title));
        const label=b.real?b.artist+' · '+b.script+(b.personal?' · 自录':''):b.label;
        detail.append(node('small',label+(row.cross?' · 同体可借齐':row.rank===3?' · 可借齐':'')+(isCurrent?' · 当前':'')));
        const amount=total?hit+'/'+total:b.rows.length.toLocaleString('zh-CN')+' 例';
        const count=node('span',amount,'matchNumber');
        item.append(strip(index.specimen(b,terms||ui.txt.value,2)),detail,count);
        item.title=raw(b)+'　'+label+(total?'　本帖可取 '+hit+' / '+total+' 字':'');
        item.setAttribute('aria-label',item.title);
        fragment.append(item);
      }
      if(!rows.length){
        const empty=node('div',null,'emptyList');
        const limited=hand.value!=='auto'||script.value!=='auto';
        empty.append(node('p',limited?'当前筛选下没有匹配的字帖。':'没有找到，试试书家、帖名或原句。'));
        if(limited)empty.append(button('在全部字帖中搜',()=>{
          const saved=query.value;
          setSource('auto',{});query.value=saved;update(true);expand(true);query.focus();
        },'link'));
        fragment.append(empty);
      }
      hits.replaceChildren(fragment);hits.scrollTop=0;
    }
    function countScripts(){
      // Switching a script releases an incompatible pin. The current row also
      // includes any manually selected reading that is still on the paper.
      for(const o of script.options){
        const projected=plan.scriptCounts.get(o.value);
        const active=o.selected,book=active?plan.main:projected?.book;
        const missing=active?plan.stats.missing:projected?.missing;
        const total=plan.tokens.length;
        const base=o.value==='auto'?'自动'+(book&&total>missing?'·'+book.script:''):o.value;
        const label=book&&!book.real?' · 字库':'';
        const count=total&&missing!=null?(missing?'缺 '+missing+' 字':'已齐'):'';
        const text=o.disabled?o.value+' · 未收':base+(count?' · '+count:'')+label;
        if(o.textContent!==text)o.textContent=text;
        const title=book&&total?raw(book)+'，'+(total-missing)+' / '+total+' 字':text;
        if(o.title!==title)o.title=title;
      }
    }
    function refresh(next){
      plan=next;
      $('sampleCount').textContent=(examples.length-(config().mode==='script'?0:wideCount))+' 条';
      const b=plan.main,n=plan.tokens.length,scoped=lib.books.filter(book=>accept(book));
      const checked=key!=='auto';
      $('miChoice').hidden=checked||hand.value!=='auto'||!scoped.some(b=>b.real&&b.artist==='米芾');
      countScripts();
      const automatic={single:'同帖优先',flow:'行气优先'}[config().strategy]||'自动择帖';
      const label=checked&&b?raw(b):automatic+(b&&n!==plan.stats.missing?' · '+b.name:'');
      $('bookLabel').textContent=label;
      $('selection').title=label;
      $('selection').dataset.key=key;
      $('bookCount').textContent='共 '+scoped.length+' 项';
      $('clearFilters').hidden=!checked&&hand.value==='auto'&&script.value==='auto';
      if(!pane.hidden)drawBooks();
    }
    const focusQuery=()=>{query.focus({preventScroll:true});query.select()};
    const disclose=()=>{const show=pane.hidden;expand(show);if(show)focusQuery()};
    toggle.onclick=$('selection').onclick=disclose;
    query.onfocus=query.onclick=()=>{if(pane.hidden)expand(true)};
    query.oninput=()=>{if(!composing)expand(true)};
    query.addEventListener('compositionstart',()=>{composing=true});
    query.addEventListener('compositionend',()=>{composing=false;expand(true)});
    $('bookPicker').addEventListener('keydown',e=>{
      if(e.isComposing||composing)return;
      if(e.key==='Escape'&&!pane.hidden){
        e.preventDefault();e.stopPropagation();expand(false);$('selection').focus({preventScroll:true});return;
      }
      if(e.key==='Enter'&&e.target===query){
        e.preventDefault();if(pane.hidden)expand(true);
        if(query.value.trim())hits.querySelector('.bookRow')?.click();return;
      }
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();if(pane.hidden)expand(true);
      const buttons=[...hits.querySelectorAll('.bookRow')],i=buttons.indexOf(e.target);
      if(!buttons.length)return;
      const target=e.key==='ArrowDown'?Math.min(buttons.length-1,i+1):i===-1?buttons.length-1:i-1;
      if(target<0)focusQuery();else buttons[target].focus();
    });
    $('bookPicker').addEventListener('focusout',e=>{
      if(e.relatedTarget&&!$('bookPicker').contains(e.relatedTarget)&&!$('filters').contains(e.relatedTarget))expand(false);
    });
    document.addEventListener('pointerdown',e=>{
      if(!pane.hidden&&!$('bookPicker').contains(e.target)&&!$('filters').contains(e.target))expand(false);
    });
    for(const el of [hand,script])el.onchange=()=>{
      filters();update(true);
    };
    $('clearFilters').onclick=reset;
    $('preferMi').onchange=()=>update(true);
    script.addEventListener('focus',flush);
    $('useAuto').onclick=()=>{
      if(lib.works.some(b=>accept(b)))selectBook('auto');else reset();
    };
    filters();
    // Keep only the two most recently used scopes (all and a selection).
    const sampleCache=new Map();
    function sampleBox(){
      flush();
      const body=open('试一例');
      dialog.classList.add('exampleDialog');
      const scope=config(),limited=scope.book!=='auto'||scope.script!=='auto'||scope.artist!=='auto';
      const bar=node('div',null,'exampleBar'),input=node('input');
      input.type='search';input.maxLength=100;input.placeholder='搜例句、书家、篇名、四字、长段…';
      input.title='可搜例句、书家、帖名、书体、篇名或字数。长段至少 20 字，字数不计标点。';
      input.id='exampleSearch';input.setAttribute('aria-label',input.title);
      const count=node('span',null,'hint'),only=node('input');
      count.id='exampleMatches';count.setAttribute('role','status');
      only.id='exampleScope';only.type='checkbox';only.checked=limited;
      const label=node('label',null,'exampleScope');label.append(only,'只看当前取帖范围');
      label.hidden=!limited;
      const line=node('div',null,'line');line.append(count,label);
      const list=node('div',null,'exampleList');list.id='exampleList';
      bar.append(input,line);body.append(bar,list);
      // A curated sample keeps the manuscript shown in its preview. The
      // current-scope list, by contrast, uses the reader's preferences.
      const options={mode:scope.mode,useStyles:scope.useStyles,limit:scope.limit,breaks:scope.breaks,preferMi:false};
      let samples=[];
      const lazy=typeof IntersectionObserver==='function'&&new IntersectionObserver(entries=>{
        for(const {target,isIntersecting} of entries){
          if(!isIntersecting||!target.isConnected)continue;
          lazy.unobserve(target);
          const glyphs=previews.get(target);
          if(glyphs)target.replaceWith(strip(glyphs));
        }
      },{root:list,rootMargin:'560px 0px'});
      const previews=new WeakMap();
      if(lazy)dialog.addEventListener('close',function dispose(){
        if(dialog.open&&list.isConnected)return;
        lazy.disconnect();dialog.removeEventListener('close',dispose);
      });
      function collect(){
        const cacheKey=JSON.stringify(only.checked?scope:options);
        samples=sampleCache.get(cacheKey);
        if(samples){filter();return}
        samples=[];
        for(const {entry:[text,book,tag,scopeRequired],i} of examples){
          if(scopeRequired&&scope.mode!==scopeRequired)continue;
          const use=only.checked?scope:{...options,book:book||'auto'};
          const p=J.examplePlan(lib,text,use);
          if(!p.main||p.stats.missing)continue;
          samples.push({i,text,book:p.main,key:book,tag,borrow:p.stats.other,peer:p.stats.peer,style:p.supplement&&p.stats.style,length:p.tokens.length,
            index:index.plain([text,tag,p.main.name,p.main.artist,p.main.script].join(' ')),
            preview:p.tokens.slice(0,4).map(t=>t.g)});
        }
        if(sampleCache.size>=2)sampleCache.delete(sampleCache.keys().next().value);
        sampleCache.set(cacheKey,samples);
        filter();
      }
      function filter(){
        if(lazy)lazy.disconnect();
        const terms=index.pieces(input.value);
        const choices=samples.filter(s=>index.matchExample(s,terms));
        count.textContent=choices.length+' 条可集齐的例句';
        const frag=document.createDocumentFragment();
        for(const s of choices){
          const b=s.book;
          const row=button(null,()=>{
            const target=only.checked?scope:{book:s.key||(scope.preferMi?s.book.key:'auto')};
            dialog.close();chooseSample(s.text,target);
          },'exampleRow');
          row.dataset.sample=s.i;
          const caption=node('span',null,'exampleCaption');
          caption.append(node('strong',s.text),node('small',
            (b.real?b.artist+' · '+b.script+' '+raw(b)+(b.personal?' · 自录':''):b.name+' · 整篇字库')+
            (s.peer?' · 同体跨书家':s.borrow?' · 同书家借字':'')+(s.style?' · 字库补字':'')+(s.tag?'　题句取自'+s.tag.replace(' · ','《')+'》':'')));
          const defer=lazy&&frag.childElementCount>=14;
          const art=strip(defer?[]:s.preview);
          row.append(art,caption);frag.append(row);
          if(defer){previews.set(art,s.preview);lazy.observe(art)}
        }
        if(!choices.length){
          const empty=node('div',null,'emptyList');
          empty.append(node('p',only.checked?'当前范围内没有能集齐的例句。':'没有匹配的例句，试试更短的词。'));
          if(only.checked)empty.append(button('查看全部例句',()=>{only.checked=false;collect()},'link'));
          frag.append(empty);
        }
        if(list.firstChild)list.scrollTop=0;
        list.replaceChildren(frag);
      }
      input.oninput=filter;only.onchange=collect;
      input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&input.value.trim())list.querySelector('button.exampleRow')?.click()};
      input.focus({preventScroll:true});collect();
    }
    refreshExamples();
    $('samples').onclick=sampleBox;
    return {get key(){return key},get index(){return index},refresh,setSource,selectBook,refreshCatalog,strip};
  }
  J.picker=picker;
})(globalThis.Jizi);
