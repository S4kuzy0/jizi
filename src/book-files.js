'use strict';
(function(J){
  const {lines,inkMap,regions,rectValid,glyph,metrics,median}=J.scan;
  const limit={side:4608,area:10500000,pages:64,cells:1600,bytes:150*1024*1024};
  const formats=['image/png','image/webp','image/jpeg','image/bmp'];
  const sizes=(w,h)=>{
    const ratio=Math.min(1,limit.side/Math.max(w,h),Math.sqrt(limit.area/(w*h)));
    return [Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio))];
  };
  function canvas(w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
  }
  function context(cv){return cv.getContext('2d',{willReadFrequently:true})}
  function imageURL(cv){return cv.toDataURL('image/webp',.97)}
  function pageOf(cv,number,source,extra={}){
    const {width:w,height:h}=cv;
    if(w<4||h<4)throw Error('图版尺寸太小，请选另一张图。');
    return {image:imageURL(cv),w,h,number,source,text:'',count:0,crop:[0,0,w,h],direction:'rtl',
      tone:'auto',level:0,seals:true,mount:true,even:false,boxes:null,...extra};
  }
  const parsePageList=(s,max)=>{
    const pages=new Set();
    for(const v of s.trim().replaceAll('，',',').split(',')){
      const parts=v.trim().match(/^(\d+)(?:\s*[-—至]\s*(\d+))?$/u);
      if(!parts)throw Error('用逗号或短横线写页码，例如 1,3-5。');
      const lo=+parts[1],hi=+(parts[2]||lo);
      if(lo<1||hi<lo||hi>max)throw Error('页码应在 1 至 '+max+' 之间，请按从小到大的范围填写。');
      if(hi-lo>=limit.pages)throw Error('一次最多取 '+limit.pages+' 页，请分批导入。');
      for(let i=lo;i<=hi;i++)pages.add(i);
      if(pages.size>limit.pages)throw Error('一次最多取 '+limit.pages+' 页。');
    }
    return [...pages];
  };
  const base64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  let reader;
  async function pdfEngine(){
    if(reader)return reader;
    const pack=JSON.parse(document.getElementById('pdfReader').textContent);
    const asModule=s=>URL.createObjectURL(new Blob([base64(s)],{type:'text/javascript'}));
    const entry=asModule(pack.main);
    try{
      const engine=await import(entry);
      engine.GlobalWorkerOptions.workerSrc=asModule(pack.worker);
      // Only static resources from the installed distribution are available.
      class BundledAssets{
        constructor(){
          this.fetch=async({filename})=>{
            if(!Object.hasOwn(pack.assets,filename))throw Error('没有对应的本地解码资源。');
            return base64(pack.assets[filename]);
          };
        }
      }
      reader={engine,BundledAssets};
      return reader;
    }finally{URL.revokeObjectURL(entry)}
  }
  async function openPDF(file){
    const {engine,BundledAssets}=await pdfEngine();
    const job=engine.getDocument({data:new Uint8Array(await file.arrayBuffer()),
      useWorkerFetch:false,BinaryDataFactory:BundledAssets,useWasm:true,isEvalSupported:false,
      useSystemFonts:true,disableFontFace:true,enableXfa:false,maxImageSize:80000000,verbosity:0});
    try{
      const pdf=await job.promise;
      return {length:pdf.numPages,close:()=>job.destroy(),async render(n){
        const page=await pdf.getPage(n);
        const orig=page.getViewport({scale:1});
        if(!Number.isFinite(orig.width+orig.height)||orig.width<=0||orig.height<=0)throw Error('这一页没有可用的画面。');
        const scale=Math.min(4,limit.side/Math.max(orig.width,orig.height),Math.sqrt(limit.area/orig.width/orig.height));
        const viewport=page.getViewport({scale});
        const cv=canvas(Math.floor(viewport.width),Math.floor(viewport.height));
        await page.render({canvas:cv,canvasContext:context(cv),viewport}).promise;
        const rec=pageOf(cv,n,file.name);
        page.cleanup();cv.width=0;return rec;
      }};
    }catch(e){await job.destroy();throw Error(e.name==='PasswordException'?'这份 PDF 受密码保护，请选可直接打开的文件。':'无法读取这份 PDF，请换用图片或另一份 PDF。')}
  }
  async function raster(src){
    const img=new Image();
    img.src=src;
    try{await img.decode()}catch{throw Error('图片解码失败，请换用清晰的 JPG、PNG 或 WebP 图版。')}
    const [w,h]=sizes(img.naturalWidth||img.width,img.naturalHeight||img.height);
    if(w<4||h<4)throw Error('图版尺寸太小，无法分字。');
    const cv=canvas(w,h),ctx=context(cv);ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,w,h);return cv;
  }
  async function readImage(file,number){
    const name=file.name||'图版',stem=name.replace(/\.[^.]+$/,'').trim();
    const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const ascii=String.fromCharCode(...header);
    if(!(header[0]===255&&header[1]===216||ascii.startsWith('\x89PNG')||
      ascii.startsWith('RIFF')&&ascii.endsWith('WEBP')||ascii.startsWith('BM')))
      throw Error('请选择 JPG、PNG、WebP、BMP 图版、PDF 或本工具导出的字帖备份。');
    const url=URL.createObjectURL(file);
    try{
      const cv=await raster(url);
      const ch=stem.match(/^(\p{Script=Han})(?:[_ -]?\d+)?$/u);
      const out=pageOf(cv,number,name,{text:ch?ch[1]:''});cv.width=0;return out;
    }finally{URL.revokeObjectURL(url)}
  }
  function paint(g){
    const cv=canvas(g.w,g.h),ctx=context(cv),pixels=ctx.createImageData(g.w,g.h);
    for(let i=0;i<g.alpha.length;i++){
      const j=i*4;pixels.data[j]=36;pixels.data[j+1]=32;pixels.data[j+2]=27;pixels.data[j+3]=g.alpha[i];
    }
    ctx.putImageData(pixels,0,0);return cv;
  }
  function mask(cv,page){
    const {width:w,height:h}=cv;
    return inkMap(context(cv).getImageData(0,0,w,h).data,w,h,page);
  }
  function stripPhoto(cv,l,t,r,b){
    const k=Math.min(1,2480/Math.max(b-t,r-l),222/Math.min(b-t,r-l));
    const copy=canvas(Math.max(1,Math.round((r-l)*k)),Math.max(1,Math.round((b-t)*k))),ctx=context(copy);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,copy.width,copy.height);
    ctx.imageSmoothingQuality='high';ctx.drawImage(cv,l,t,r-l,b-t,0,0,copy.width,copy.height);
    const jpg=copy.toDataURL('image/jpeg',.87).split(',')[1];
    copy.width=0;return jpg;
  }
  function transcription(p){
    const parts=lines(p.text,p.count);
    if(parts.length>140||parts.some(col=>col.length>220)||parts.flat().length>limit.cells)
      throw Error('这一页的释文太长，请按行换行或分批取字。');
    return parts;
  }
  // Paste a whole transcription at once, keeping the user's reading order.
  // Blank lines separate scans. A ruled copy may instead have a fixed grid.
  function batchText(text,n,chars=0,bands=0){
    let sheets=[];
    if(chars||bands){
      if(!Number.isInteger(chars)||!Number.isInteger(bands)||chars<1||chars>220||bands<1||bands>140)
        throw Error('请填每行或每列的字数，以及每页行数或列数。');
      const cells=lines(text).flat();
      for(let i=0;i<cells.length;i+=chars*bands){
        sheets.push(lines(cells.slice(i,i+chars*bands).join(''),chars).map(r=>r.join('')).join('\n'));
      }
    }else{
      sheets=text.trim().replace(/\r\n?/g,'\n').split(/\n[^\S\n]*\n+/).map(t=>t.trim()).filter(Boolean);
    }
    if(sheets.length!==n)throw Error('已分为 '+sheets.length+' 页，需与 '+n+' 页图版一一对应。');
    let written=0,total=0;
    for(const [i,pageText] of sheets.entries()){
      if(pageText.length>8000)throw Error('第 '+(i+1)+' 页释文过长。');
      const cells=transcription({text:pageText,count:0}).flat(),ink=cells.filter(c=>c!=='·').length;
      if(!ink)throw Error('第 '+(i+1)+' 页没有汉字。');
      written+=ink;total+=cells.length;
    }
    if(total>limit.cells)throw Error('每帖最多 1,600 个字位，请分帖录入。');
    return {sheets,written};
  }
  function applyBatch(pages,parts,model){
    return pages.map((page,i)=>{
      const next={...page,text:parts[i],count:0};
      if(model&&model!==page){
        const ratio=[page.w/model.w,page.h/model.h];
        const crop=model.crop.map((x,i)=>Math.round(x*ratio[i%2]));
        if(!rectValid(crop,page.w,page.h))throw Error('第 '+(i+1)+' 页比例相差过大，请取消沿用正文框。');
        Object.assign(next,{crop,direction:model.direction,even:model.even,boxes:null});
      }
      const rows=transcription(next);
      if(next.boxes&&(next.boxes.length!==rows.length||rows.some((r,j)=>r.length!==next.boxes[j].length)))
        next.boxes=null;
      return next;
    });
  }
  const required=(v,cap,what)=>{
    if(typeof v!=='string'||!v.trim()||v.length>cap)throw Error('请填写有效的'+what+'。');
    return v.trim();
  };
  const validatePage=(page,k)=>{
    if(!page||typeof page!=='object')throw Error('备份第 '+k+' 页无法读取。');
    const {w,h,number,source,image,text,crop,direction,count,tone,level,seals,even,boxes}=page;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<4||h<4||w*h>limit.area||
      Math.max(w,h)>limit.side||!rectValid(crop,w,h)||!Number.isInteger(number)||number<=0||
      !['rtl','ltr','rows'].includes(direction)||!['white','black','auto'].includes(tone)||
      !Number.isInteger(level)||Math.abs(level)>100||!Number.isInteger(count)||count<0||count>220||
      typeof text!=='string'||text.length>8000||typeof image!=='string'||image.length>limit.bytes||
      !/^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/|webp;base64,UklGR)/.test(image))
      throw Error('第 '+k+' 页图版或参数无效，请重新选图。');
    const rows=transcription(page);
    if(!rows.flat().some(c=>c!=='·'))throw Error('第 '+k+' 页还没有汉字释文。请按原帖顺序录入。');
    if(boxes!=null&&(!Array.isArray(boxes)||rows.length!==boxes.length||!rows.every((v,j)=>
      Array.isArray(boxes[j])&&v.length===boxes[j].length&&boxes[j].every(b=>rectValid(b,w,h)))))
      throw Error('第 '+k+' 页字框与释文不符，请重新分字。');
    if(boxes&&boxes.flat().reduce((sum,[l,t,r,b])=>sum+(r-l)*(b-t),0)>limit.area*3)
      throw Error('第 '+k+' 页字框重叠过多。');
    return {w,h,number,source:typeof source==='string'?source.slice(0,180):'',image,text,crop,direction,
      count,tone,level,seals:seals!==false,mount:page.mount!==false,even:!!even,boxes:boxes||null};
  };
  function metadata(data){
    const name=required(data.name,72,'帖名'),artist=(typeof data.artist==='string'?data.artist:'').trim().slice(0,46)||'佚名';
    const script=required(data.script,16,'书体');
    if(artist==='auto'||script==='auto')throw Error('请明确书家、书体。');
    return {name,artist,script,note:String(data.note||'').trim().slice(0,240)};
  }
  function validate(data){
    if(!data||!Array.isArray(data.pages)||!data.pages.length||data.pages.length>limit.pages)
      throw Error('请选择 1 至 '+limit.pages+' 页图版。');
    let count=0,size=0;
    const pages=data.pages.map((p,i)=>{
      try{
        const clean=validatePage(p,i+1);
        count+=transcription(clean).flat().length;size+=clean.image.length;
        if(count>limit.cells||size>limit.bytes)throw Error('单帖可录 1,600 字，图版合计不超过 150 MB，请分帖导入。');
        return clean;
      }catch(e){e.page=i;throw e}
    });
    return {...metadata(data),pages};
  }
  function loadBackup(text){
    let data;
    try{data=JSON.parse(text)}catch{throw Error('无法解析备份。这一入口只接受集字导出的字帖备份。')}
    if(data?.format!=='jizi-book'||data.version!==1)throw Error('请选用「我的字帖」导出的 .jizi.json 备份，逐字出处清单不含图版。');
    return validate(data.book);
  }
  function backup(data){
    return new Blob([JSON.stringify({format:'jizi-book',version:1,book:validate(data)})],{type:'application/json'});
  }
  function bookFrom(data,key){
    const {artist,script,name,note}=metadata(data);
    return {name,artist,script,note,source:'work',personal:true,key,lines:[],rows:[],outlines:{},
      isolated:/^(?:佚名|佚|失名|无名氏?|無名氏?|无款|無款|匿名|未知|不明|不详|不詳|未署名|未详|未詳|书家不详|書家不詳)$/.test(artist),
      credit:'用户导入 · '+artist+'《'+name+'》 · '+script+(note?'。'+note:''),
      licence:'自备图版，来源与书体由导入者填写。',scan:'',url:''};
  }
  const pageError=(k,msg)=>Object.assign(new Error('第 '+(k+1)+' 页'+msg),{page:k});
  function tracePiece(g,source){
    const factor=Math.min(1,Math.sqrt(1500000/(g.w*g.h)));
    if(factor===1)return J.traceInk(g.alpha,g.w,g.h);
    // Bound the temporary field for large scans. Keep original coordinates.
    const w=Math.max(1,Math.round(g.w*factor)),h=Math.max(1,Math.round(g.h*factor));
    const down=canvas(w,h),ctx=context(down);
    ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,w,h);
    const rgba=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
    for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3];
    down.width=0;
    return J.traceInk(alpha,w,h,g.w,g.h);
  }
  async function attachPage(book,page,cv,k,advance=()=>{}){
    let frame=Date.now();
    if(cv.width!==page.w||cv.height!==page.h)throw pageError(k,'图像尺寸变化，请重新导入。');
    const rows=transcription(page),im=mask(cv,page),horizontal=page.direction==='rows';
    const boxes=regions(im,page,rows),measures=[],start=book.lines.length;
    page.boxes=boxes;
    let area=0;
    for(const band of boxes)for(const [l,t,r,b] of band)area+=(r-l)*(b-t);
    if(area>limit.area*3)throw pageError(k,'字框重叠过多，请重新分字。');
    for(const [j,row] of rows.entries()){
      const cells=boxes[j],l=Math.min(...cells.map(a=>a[0])),t=Math.min(...cells.map(a=>a[1])),
        r=Math.max(...cells.map(a=>a[2])),b=Math.max(...cells.map(a=>a[3]));
      const slot=book.lines.length;
      book.lines.push([page.number,j+1,(l+r)/2,t,b,row.join(''),stripPhoto(cv,l,t,r,b),
        {horizontal,left:l,right:r,leaf:k+1}]);
      for(const [i,ch] of row.entries()){
        if(ch==='·')continue;
        const g=glyph(im,cells[i]);
        if(!g||g.w*g.h<6||!g.alpha.some(v=>v>90))
          throw Object.assign(pageError(k,'第 '+(j+1)+(horizontal?' 行':' 列')+'的「'+ch+'」没有取到墨迹。请调字框、调墨色或改填“·”。'),{cell:[j,i]});
        let m;
        try{m=metrics({buf:g.alpha,w:g.w,h:g.h})}catch{throw pageError(k,'「'+ch+'」墨迹过少，请调墨色或校正字框。')}
        const glyphCanvas=paint(g),png=glyphCanvas.toDataURL('image/png').split(',')[1];
        try{book.outlines[slot+'/'+(i+1)]=tracePiece(g,glyphCanvas)}
        catch{throw Object.assign(pageError(k,'「'+ch+'」无法描摹，请检查字框或墨色。'),{cell:[j,i]})}
        finally{glyphCanvas.width=0}
        if(!png)throw pageError(k,'字图过大，请按正文区域缩小框选范围。');
        measures.push(Math.max(g.h,g.w));
        book.rows.push([ch,slot,i+1,g.x,g.y,g.w,g.h,m,png]);
        if(Date.now()-frame>48){await advance(book.rows.length);frame=Date.now()}
      }
    }
    const unit=Math.max(6,median(measures)*1.09);
    for(let i=start;i<book.lines.length;i++)book.lines[i][7].unit=unit;
    return unit;
  }
  async function compile(data,key,progress=()=>{}){
    const record=validate(data),book=bookFrom(record,key),units=[];
    for(const [i,page] of record.pages.entries()){
      await progress(i+1,record.pages.length);
      const cv=await raster(page.image);
      try{units.push(await attachPage(book,page,cv,i,n=>progress(i+1,record.pages.length,n)))}
      finally{cv.width=0}
    }
    book.unit=median(units);book.pageCount=record.pages.length;
    return {book,record};
  }
  J.files={limit,formats,openPDF,raster,readImage,parsePageList,pageOf,context,canvas,paint,mask,
    transcription,batchText,applyBatch,loadBackup,backup,metadata,validate,bookFrom,attachPage,compile};
})(globalThis.Jizi);
