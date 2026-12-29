'use strict';
(function(J){
  function importer(ui){
    const {$,node,button,opt,save,lib}=ui,F=J.files,dialog=$('importDialog');
    const store=J.personalStore(),parts=['impStart','impEdit','impBooks','impPDF','impBatch','impAsk'];
    let screen='impStart',draft=null,editing='',pageIndex=0,working=false,dirty=false,adding=false;
    let target=null,pdf=null,pdfIndex=1,pdfPreview=null,pending=null;
    const mine=()=>lib.works.filter(b=>b.personal);
    const notice=(msg,warn=false)=>{
      const el=$('impNotice');el.textContent=msg||'';el.hidden=!msg;el.classList.toggle('warn',warn);
    };
    const cutter=J.cutter({$,node,button,notice,changed(){
      dirty=true;
      const option=$('impPages').options[pageIndex],p=draft?.pages[pageIndex];
      if(option&&p)option.textContent=pageLabel(p,pageIndex);
    }});
    function show(id){
      screen=id;notice('');dialog.classList.toggle('editing',id==='impEdit');
      for(const name of parts)$(name).hidden=name!==id;
      $('impTotal').textContent=mine().length||'';
      $('impMine').setAttribute('aria-pressed',String(id==='impBooks'));
      $('impNew').setAttribute('aria-pressed',String(id!=='impBooks'));
      $('impNew').disabled=id==='impAsk';$('impMine').disabled=id==='impAsk';
      $('impTitle').textContent=id==='impEdit'&&editing?'校订字帖':id==='impBooks'?'字帖管理':'导入字帖';
      if(id==='impEdit')requestAnimationFrame(()=>cutter.resize());
    }
    function ask(title,message,yes,action){
      const prev=screen;
      pending=ok=>{
        pending=null;show(prev);
        if(ok)action();
      };
      show('impAsk');$('impAskTitle').textContent=title;$('impAskInfo').textContent=message;
      $('impYes').textContent=yes;$('impNo').focus();
    }
    const waitPaint=()=>new Promise(resolve=>setTimeout(resolve,12));
    async function run(fn){
      if(working)return;
      working=true;dialog.setAttribute('aria-busy','true');
      const block=dialog.querySelector('.impMain');
      block.inert=true;
      try{await fn()}
      catch(e){notice(e?.message||'未能完成，请检查图版。',true)}
      finally{working=false;dialog.removeAttribute('aria-busy');block.inert=false}
    }
    function refreshHeader(){
      const n=mine().length;
      $('impTotal').textContent=n||'';$('openImport').title=n?'导入字帖 · 已有 '+n+' 件自录字帖':'导入字帖';
      const hands=$('impHands');
      hands.replaceChildren(...[...new Set(lib.books.map(b=>b.artist))].map(name=>opt(name,name)));
      const styles=$('impScript'),old=styles.value;
      styles.length=1;
      for(const s of [...new Set([...ui.index().scripts,'小篆','魏碑','瘦金体'])])styles.append(opt(s,s));
      if(old)styles.value=old;
    }
    const ready=(async()=>{
      const books=await store.open();
      const errors=[];
      for(const b of books){
        try{lib.put(b)}catch{errors.push(b.name||'未命名')}
      }
      if(books.length)ui.changed();
      refreshHeader();
      return errors;
    })();
    function reset(){
      dirty=false;cutter.clear();draft=null;editing='';pageIndex=0;
      for(const id of ['impName','impArtist','impNote','impScript','impText'])$(id).value='';
      $('impFile').value='';$('batchFile').value='';$('batchText').value='';
      if(pdf){pdf.close().catch(()=>{});pdf=null}
      pdfPreview=null;$('pdfShot').replaceChildren();
    }
    function leave(fn){
      if(working)return;
      const go=()=>{reset();fn()};
      if(dirty)ask('放弃本次修改？','已保存的字帖不受影响。本次尚未保存的图版、释文和字框会丢失。','放弃修改',go);
      else go();
    }
    function close(){
      if(working)return;
      if(pending){pending(false);return}
      if(screen==='impBatch'){cancelBatch();return}
      if(screen==='impPDF'){cancelPDF();return}
      if(screen==='impEdit'&&cutter.cancel())return;
      leave(()=>dialog.close());
    }
    const draftMeta=()=>({name:$('impName').value,artist:$('impArtist').value,
      script:$('impScript').value,note:$('impNote').value});
    const pickerWords=()=>ui.index().canonical($('impArtist').value);
    function normalizeAuthor(){
      const value=$('impArtist').value.trim();
      const who=pickerWords();
      if(!value||!who||who===value||who.startsWith('传'))return;
      $('impArtist').value=who;notice('「'+value+'」归入书家「'+who+'」，同体原帖之间可以补字。');
    }
    function pageLabel(page,i){
      const label=page.source.toLowerCase().endsWith('.pdf')?' · PDF '+page.number+' 页':'';
      return '第 '+(i+1)+' / '+draft.pages.length+' 页'+label+(page.text.trim()?'':' · 未录');
    }
    function inform(){
      $('impBatchOpen').hidden=draft.pages.length===1;
      $('impPrev').disabled=pageIndex===0;$('impNext').disabled=pageIndex===draft.pages.length-1;
      const pages=$('impPages');pages.replaceChildren();
      for(const [i,page] of draft.pages.entries())pages.append(opt(i+1,pageLabel(page,i)));
      pages.value=String(pageIndex+1);pages.title=draft.pages[pageIndex].source;
    }
    async function turn(i){
      cutter.flush();pageIndex=i;inform();
      await cutter.show(draft.pages[i]);
    }
    async function edit(data,key=''){
      await ready;
      draft=data;editing=key;dirty=!key;refreshHeader();
      $('impName').value=data.name;$('impArtist').value=data.artist==='佚名'?'':data.artist;
      if(data.script&&![...$('impScript').options].some(o=>o.value===data.script))
        $('impScript').append(opt(data.script,data.script));
      $('impScript').value=data.script;$('impNote').value=data.note;
      const durable=!!key&&!store.temporary(key),keep=$('impKeep');
      keep.disabled=!store.active()||durable;keep.checked=store.active()&&(!key||durable);
      $('impKeepText').textContent=!store.active()?'仅本次可用，请导出备份':durable?'保留在此浏览器':'在此浏览器保留';
      $('impSave').textContent=key?'保存修改':'加入书架';
      show('impEdit');
      dialog.querySelector('.impMain').scrollTop=0;dialog.querySelector('.impControls').scrollTop=0;
      await turn(0);
    }
    async function addPages(pages){
      if(!pages.length)return;
      if(adding&&draft){
        if(pages.length+draft.pages.length>F.limit.pages)throw Error('单帖最多 '+F.limit.pages+' 页，请分帖录入。');
        const next=draft.pages.length;
        draft.pages.push(...pages);dirty=true;
        show('impEdit');await turn(next);
      }else{
        let title=pages[0].source.replace(/\.[^.]+$/,'').trim().slice(0,72);
        if(pages[0].text||/^(?:img|image|clipboard|screenshot|扫描|微信图片|截图)[\s_0-9-]*$/i.test(title))title='';
        if(target&&pages.length===1&&!pages[0].text)pages[0].text=target.ch;
        await edit({name:title,artist:'',script:target?.script||'',note:'',pages});
        if(target)notice('请按图核对「'+target.ch+'」和书体。多字图请改成完整释文，署名后才可用于其他帖的同体补字。');
      }
    }
    function previewBatch(){
      const grid=$('batchGrid').checked,info=$('batchSummary');
      $('batchShape').hidden=!grid;
      const unit=draft.pages[pageIndex].direction==='rows'?'行':'列';
      $('batchHelp').textContent=grid?'从头按固定字数排列，每页最后一'+unit+'写完后换页。标点和换行不占字位，跳过一字填「·」。':
        '按图版顺序粘贴。每'+unit+'一行，页与页之间留一空行，跳过一字填「·」。';
      try{
        const pages=draft.pages,n=pages.length;
        if(!$('batchText').value.trim()){
          info.textContent='待填 '+n+' 页释文';info.classList.remove('warn');$('batchApply').disabled=true;return;
        }
        const {sheets,written}=F.batchText($('batchText').value,n,grid?+$('batchChars').value||-1:0,grid?+$('batchBands').value||-1:0);
        const records=F.applyBatch(pages,sheets,$('batchFrame').checked?pages[pageIndex]:null);
        info.textContent='共 '+n+' 页 · '+written+' 字，应用后可逐页校对';
        info.classList.remove('warn');$('batchApply').disabled=false;
        return records;
      }catch(e){
        info.textContent=e.message;info.classList.add('warn');$('batchApply').disabled=true;
      }
    }
    function bulkOpen(){
      cutter.flush();show('impBatch');
      const p=draft.pages[pageIndex],unit=p.direction==='rows'?'行':'列',rows=F.transcription(p);
      $('batchCharsLabel').textContent='每'+unit+'字数';$('batchBandsLabel').textContent='每页'+unit+'数';
      $('batchFrameLabel').textContent='其余页沿用第 '+(pageIndex+1)+' 页的正文框、分字方法和阅读顺序';
      $('batchText').value=draft.pages.map(item=>item.count?F.transcription(item).map(v=>v.join('')).join('\n'):item.text.trim()).join('\n\n').trim();
      $('batchGrid').checked=$('batchFrame').checked=false;
      $('batchChars').value=p.count||rows[0]?.length||'';
      $('batchBands').value=rows.length||'';
      previewBatch();$('impBatch').scrollTop=0;$('batchText').focus();
    }
    function cancelBatch(){$('batchText').value='';show('impEdit')}
    $('impBatchOpen').onclick=()=>run(bulkOpen);
    for(const id of ['batchText','batchChars','batchBands','batchGrid','batchFrame'])$(id).oninput=previewBatch;
    $('batchCancel').onclick=cancelBatch;
    $('batchApply').onclick=()=>run(async()=>{
      const pages=previewBatch();if(!pages)return;
      draft.pages=pages;dirty=true;cancelBatch();await turn(pageIndex);
      notice('已填入 '+pages.length+' 页释文。请切换各页复核字框，再保存字帖。');
    });
    $('batchPick').onclick=()=>{$('batchFile').value='';$('batchFile').click()};
    $('batchFile').onchange=e=>run(async()=>{
      const file=e.target.files[0];if(!file)return;
      if(file.size>150000)throw Error('请选用较短的 UTF-8 纯文本。');
      const text=await file.text();
      if(text.includes('\ufffd')||text.length>32000)throw Error('请用 UTF-8 纯文本，或直接粘贴所需段落。');
      $('batchText').value=text;notice('');previewBatch();
    });
    async function previewPDF(n){
      pdfIndex=n;
      $('pdfWhere').textContent=n+' / '+pdf.length;
      $('pdfBack').disabled=n<=1;$('pdfNext').disabled=n===pdf.length;
      notice('正在读取第 '+n+' 页…');
      const page=pdfPreview=await pdf.render(n);
      const img=node('img');img.alt='PDF 第 '+n+' 页预览';img.src=page.image;
      $('pdfShot').replaceChildren(img);notice('');
    }
    function cancelPDF(){
      if(pdf)pdf.close().catch(()=>{});
      pdf=null;pdfPreview=null;$('pdfShot').replaceChildren();
      show(draft?'impEdit':'impStart');
    }
    async function pdfAccept(){
      const numbers=F.parsePageList($('pdfRange').value,pdf.length),pages=[];
      if(numbers.length+(draft?.pages.length||0)>F.limit.pages)throw Error('单帖最多 '+F.limit.pages+' 页。');
      let size=0;
      for(const n of numbers){
        notice('正在取第 '+n+' 页 · '+(pages.length+1)+' / '+numbers.length);await waitPaint();
        const page=pdfPreview?.number===n?pdfPreview:await pdf.render(n);size+=page.image.length;
        if(size>F.limit.bytes)throw Error('所选图版太大，请分两次录成不同字帖。');
        pages.push(page);
      }
      cancelPDF();await addPages(pages);
    }
    function pick(append=false){
      if(working)return;
      adding=append;const file=$('impFile');
      file.value='';file.click();
    }
    async function load(files,append){
      if(!files.length||working)return;
      await run(async()=>{
        adding=append;
        const first=files[0],isPDF=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name);
        if(files.length+(append?draft.pages.length:0)>F.limit.pages)throw Error('单帖最多 '+F.limit.pages+' 页，请分批导入。');
        if(files.some(f=>f.size>F.limit.bytes))throw Error('单个文件请控制在 150 MB 以内。');
        notice('正在读取图版…');await waitPaint();
        if(files.some(f=>/\.json$/i.test(f.name))){
          if(files.length!==1||append)throw Error('字帖备份包含完整书目。请在「录入」中单独选择一个备份。');
          const restored=F.loadBackup(await first.text());
          for(const [i,page] of restored.pages.entries()){
            notice('正在检查备份图版 '+(i+1)+' / '+restored.pages.length+'…');
            const cv=await F.raster(page.image);
            const valid=cv.width===page.w&&cv.height===page.h;cv.width=0;
            if(!valid)throw Error('备份第 '+(i+1)+' 页图版尺寸不符，请重新选择文件。');
          }
          await edit(restored);
          notice('已读入备份。核对后可另存为一件新帖，原有字帖不会被覆盖。');
        }else if(files.some(isPDF)){
          if(files.length!==1)throw Error('请单独选择一份 PDF，取页后可继续添页。');
          pdf=await F.openPDF(first);
          $('impPDFTitle').textContent=first.name+' · 共 '+pdf.length+' 页';
          $('pdfRange').value='1';show('impPDF');await previewPDF(1);
        }else{
          const out=[];let size=0;
          for(const file of files){
            notice('正在读取图版 '+(out.length+1)+' / '+files.length+'…');
            const page=await F.readImage(file,(append?draft.pages.length:0)+out.length+1);
            size+=page.image.length;
            if(size>F.limit.bytes)throw Error('图版过大，请分成几本字帖。');
            out.push(page);
          }
          await addPages(out);
        }
      });
    }
    function use(b,trial){
      reset();dialog.close();
      if(trial)ui.trial(J.excerpt(b),{book:b.key});
      else ui.choose(b.key);
    }
    async function submit(trial){
      cutter.flush();normalizeAuthor();
      if(!$('impName').value.trim()){$('impName').focus();throw Error('请填写帖名，方便以后找到这件字帖。')}
      if(!$('impScript').value){$('impScript').focus();throw Error('请选择这件字帖的书体。')}
      const existing=lib.books.find(b=>b.key===editing);
      const key=editing||('local-'+crypto.randomUUID());
      let result;
      try{
        result=await F.compile({...draftMeta(),pages:draft.pages},key,async(i,n,total)=>{
          notice('正在取字 · '+i+' / '+n+' 页'+(total?' · 已描摹 '+total+' 字':''));await waitPaint();
        });
      }catch(e){
        if(Number.isInteger(e.page)){
          if(e.page!==pageIndex)await turn(e.page);
          if(e.cell)cutter.choose(...e.cell,'page');
        }
        throw e;
      }
      const {book,record}=result;
      book.created=existing?.created||Date.now();
      try{await store.save(book,record,$('impKeep').checked)}
      catch{
        if(!existing||store.temporary(key))
          throw Error('本机保存未成功。可取消勾选「在此浏览器保留」后加入书架，再手动导出备份。');
        throw Error('本机空间不足或不可用，原有字帖已保留，请暂勿关闭窗口。');
      }
      lib.put(book);refreshHeader();ui.changed(editing);
      if(target&&!editing&&!trial){
        const request=target;target=null;
        reset();dialog.close();ui.backToText?.(request,book,store.temporary(book.key));return;
      }
      if(trial)use(book,true);
      else{
        reset();list();
        notice('《'+book.name+'》已加入书架 · '+book.pageCount+' 页 '+book.rows.length+' 字。'+
          (store.temporary(book.key)?'仅本次打开可用，请及时导出备份。':'可按原文试写，或用于当前题字。'));
      }
    }
    function list(){
      show('impBooks');refreshHeader();$('impFind').value='';drawList();
    }
    function drawList(){
      const all=mine().sort((a,b)=>b.created-a.created),index=ui.index();
      const terms=index.pieces($('impFind').value);
      const rows=$('impBookList');rows.replaceChildren();
      const keys=new Set(index.results($('impFind').value,all.map(book=>({book})),()=>true,true).map(r=>r.book.key));
      for(const b of all){
        if(terms.length&&!keys.has(b.key))continue;
        const entry=node('article',null,'mineItem'),cap=node('div'),actions=node('div',null,'impActions');
        entry.dataset.key=b.key;
        const read=async()=>{
          const record=await store.source(b.key);
          if(!record)throw Error('本机未找到这份原稿。请从字帖备份恢复。');
          return record;
        };
        cap.append(node('strong',b.name),node('small',b.artist+' · '+b.script+' · '+b.pageCount+' 页 · '+b.rows.length+' 字'+
          (store.temporary(b.key)?' · 仅本次':'')));
        actions.append(button('用于题字',()=>use(b,false),'outline'),button('试写',()=>use(b,true),'link'),
          button('校订',()=>run(async()=>edit(await read(),b.key))),
          button('导出备份',()=>run(async()=>{
            const stem=b.name.replace(/[\\/:*?"<>|\u0000-\u001f]/gu,'_');
            save('集字-'+stem+'.jizi.json',F.backup(await read()));
            notice('已生成「'+stem+'」的图版和校字备份。');
          })),
          button('移除',()=>ask('移除《'+b.name+'》？','将从此浏览器移除这件自录字帖和对应图版。已导出的备份、原始文件和内置字帖不会变化。','确认移除',()=>run(async()=>{
            await store.remove(b.key);
            lib.remove(b.key);ui.changed(b.key);refreshHeader();drawList();
            notice('已移除《'+b.name+'》。');
          })),'discard'));
        entry.append(ui.strip(index.specimen(b,'',3)),cap,actions);rows.append(entry);
      }
      if(!rows.childElementCount)rows.append(node('p',all.length?'没有匹配的自录字帖。':'尚无自录字帖。录入并保存后，可在这里校订、试写或导出备份。','emptyMine'));
    }
    async function demo(){
      const b=lib.works.find(v=>v.key==='lanting'),cv=F.canvas(576,1024),ctx=F.context(cv);
      const lines=['天朗氣清','惠風和暢'];
      ctx.fillStyle='#f3ebd7';ctx.fillRect(0,0,cv.width,cv.height);
      for(const [i,row] of lines.entries())for(const [j,ch] of Array.from(row).entries()){
        const g=lib.lookup.get(lib.simple(ch))?.find(v=>v.book===b);
        if(!g)throw Error('示例图版不完整。');
        const img=new Image();img.src='data:image/png;base64,'+g.png;await img.decode();
        const k=Math.min(184/g.w,192/g.h);
        ctx.drawImage(img,402-i*228-g.w*k/2,166+j*230-g.h*k/2,g.w*k,g.h*k);
      }
      const page=F.pageOf(cv,1,'兰亭序取字练习',{text:lines.join('\n')});
      await edit({name:'兰亭序 · 取字练习',artist:b.artist,script:b.script,note:'演示图由原字重排。'+b.credit,pages:[page]});
      notice('已填好八个字的示例释文。试试点字、拖动角点，再点「保存并试写」。');
    }
    function illustrate(){
      const target=$('impIllustration');if(target.childElementCount)return;
      for(const line of lib.works.find(v=>v.key==='lanting').lines.slice(0,5).reverse()){
        const im=node('img');im.alt='';im.src='data:image/jpeg;base64,'+line[6];target.append(im);
      }
    }
    function open(want){
      if(dialog.open)return;
      target=want?.ch?want:null;
      dialog.showModal();illustrate();show('impStart');
      if(target)notice('补录'+(target.script||'')+'「'+target.ch+'」。单字图会预填释文。请核对书家和书体，保存后返回原句。');
      ready.then(errors=>{if(errors.length&&screen==='impStart')notice('有个别保存的字帖读取失败。可用导出的备份恢复。',true)});
    }
    $('openImport').onclick=()=>open();
    $('impNew').onclick=()=>{if(screen!=='impStart')leave(()=>show('impStart'))};
    window.addEventListener('beforeunload',e=>{
      if(dialog.open&&dirty){e.preventDefault();e.returnValue=true}
    });
    $('impMine').onclick=()=>leave(()=>run(async()=>{target=null;await ready;list()}));
    $('impMore').onclick=()=>show('impStart');
    $('impFind').oninput=drawList;
    $('impChoose').onclick=()=>pick(false);$('impAdd').onclick=()=>pick(true);
    $('impDemo').onclick=()=>run(demo);
    $('impFile').onchange=e=>load(Array.from(e.target.files),adding);
    $('impSave').onclick=()=>run(()=>submit(false));$('impUse').onclick=()=>run(()=>submit(true));
    $('impClose').onclick=close;dialog.oncancel=e=>{e.preventDefault();close()};
    $('impYes').onclick=()=>pending?.(true);$('impNo').onclick=()=>pending?.(false);
    $('impPrev').onclick=()=>run(()=>turn(pageIndex-1));$('impNext').onclick=()=>run(()=>turn(pageIndex+1));
    $('impPages').onchange=e=>run(()=>turn(Number(e.target.value)-1));
    $('impOmit').onclick=()=>ask('移除这页图版？','本次录入将不包括当前页。原始文件保留。','移除本页',()=>run(async()=>{
      if(draft.pages.length===1){reset();show('impStart');return}
      draft.pages.splice(pageIndex,1);dirty=true;await turn(Math.min(pageIndex,draft.pages.length-1));
    }));
    for(const id of ['impName','impArtist','impNote','impScript'])$(id).oninput=()=>{dirty=true};
    $('impArtist').onchange=normalizeAuthor;
    $('pdfBack').onclick=()=>run(()=>previewPDF(pdfIndex-1));$('pdfNext').onclick=()=>run(()=>previewPDF(pdfIndex+1));
    $('pdfCurrent').onclick=()=>{$('pdfRange').value=pdfIndex};
    $('pdfCancel').onclick=cancelPDF;$('pdfApply').onclick=()=>run(pdfAccept);
    dialog.addEventListener('click',e=>{if(working){e.stopImmediatePropagation();e.preventDefault()}},true);
    const drop=$('impDrop');
    function receive(files){if(screen==='impStart'||screen==='impEdit')load(files,screen==='impEdit')}
    dialog.ondragover=e=>{
      if(!e.dataTransfer.types.includes('Files'))return;
      e.preventDefault();if(screen==='impStart')drop.classList.add('drag');
    };
    dialog.ondragleave=()=>drop.classList.remove('drag');
    dialog.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');receive([...e.dataTransfer.files])};
    document.addEventListener('paste',e=>{
      if(!dialog.open||!e.clipboardData?.files.length)return;
      e.preventDefault();receive([...e.clipboardData.files]);
    });
    // Dropping a local file over the sheet should never navigate away from a draft.
    document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()});
    document.addEventListener('drop',e=>{
      if(!e.dataTransfer?.files.length)return;
      e.preventDefault();
      if(dialog.open||document.querySelector('dialog[open]')||working)return;
      open();receive([...e.dataTransfer.files]);
    });
    return {open,ready};
  }
  J.importer=importer;
})(globalThis.Jizi);
