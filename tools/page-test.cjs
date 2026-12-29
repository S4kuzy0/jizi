'use strict';
// DOM-only integration test. No browser, download, network resource, or desktop.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createCanvas,Image,loadImage,Path2D}=require('@napi-rs/canvas');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=readFileSync(process.argv[2]||join(__dirname,'..','集字.html'),'utf8');
const marker='id="catalog">',start=html.indexOf(marker)+marker.length;
const end=html.indexOf('</script>',start),code=html.slice(html.indexOf('<script>',end)+8,html.lastIndexOf('</script>'));
assert.ok(start>marker.length&&end>start);
const scenario=require('./studio-flow.cjs');
const fillOnly=process.argv.includes('--fill'),studioOnly=process.argv.includes('--studio');
const oldShelf=fillOnly?scenario.fixture():null;
const errors=[],downloads=[],urls=new Map();
const vc=new VirtualConsole();
vc.on('jsdomError',err=>errors.push(err));
vc.on('error',err=>errors.push(err));
const dom=new JSDOM(html.slice(0,start)+html.slice(end),{
  url:'https://jizi.example.invalid/',virtualConsole:vc,runScripts:'outside-only',pretendToBeVisual:true
});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),q=s=>d.querySelector(s);
const tick=(ms=8)=>new Promise(resolve=>setTimeout(resolve,ms));
function signal(el,name){el.dispatchEvent(new w.Event(name,{bubbles:true}))}
function set(id,value,type='change'){const el=$(id);el.value=value;signal(el,type)}
function input(text){set('text',text,'input')}
function search(text){set('query',text,'input')}
function key(el,k,composing=false){el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,isComposing:composing}))}
function selectBook(id){
  search('');
  const button=id==='auto'?$('useAuto'):q('.bookRow[data-key="'+id+'"]');
  assert.ok(button,'可见书目 '+id);button.click();
  if(id==='auto'&&!$('bookPane').hidden)$('toggleBooks').click();
}
function sample(n){
  $('samples').click();const b=q('.exampleRow[data-sample="'+n+'"]');
  assert.ok(b,'试一例 '+n);b.click();
}
function check(){if(errors.length)throw errors[0];assert.ok($('error').hidden,$('error').textContent)}
async function until(cond,description){
  for(let i=0;i<240;i++){
    if(errors.length)throw errors[0];
    if(cond())return;
    await tick();
  }
  throw Error(description+' '+$('error').textContent);
}
async function ready(){
  await until(()=>$('sheet').getAttribute('aria-busy')==='false','等待预览');
  check();
}
function canvas(el){
  if(!el._native||el._native.width!==el.width||el._native.height!==el.height){
    const c=createCanvas(el.width,el.height),ctx=c.getContext('2d');
    for(const method of ['drawImage','createPattern']){
      const raw=ctx[method].bind(ctx);
      ctx[method]=(from,...args)=>raw(from._native||from,...args);
    }
    el._native=c;
  }
  return el._native;
}
w.Image=Image;w.Path2D=Path2D;w.structuredClone=structuredClone;
w.HTMLCanvasElement.prototype.toDataURL=function(type,quality){return canvas(this).toDataURL(type,quality)};
w.HTMLCanvasElement.prototype.getContext=function(){return canvas(this).getContext('2d')};
w.HTMLCanvasElement.prototype.toBlob=function(cb){cb(new w.Blob([canvas(this).toBuffer('image/png')],{type:'image/png'}))};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
w.matchMedia=()=>({matches:false});
w.URL.createObjectURL=blob=>{const key='blob:test/'+urls.size;urls.set(key,blob);return key};
w.URL.revokeObjectURL=url=>urls.delete(url);
w.HTMLAnchorElement.prototype.click=function(){
  assert.ok(this.download);downloads.push({name:this.download,blob:urls.get(this.href)});
};
Object.defineProperties($('viewport'),{clientWidth:{value:1000},clientHeight:{value:780}});
$('catalog').textContent=oldShelf?.catalog||html.slice(start,end);
w.eval(code);


async function checkSVG(dl,count){
  assert.ok(dl.name.endsWith('.svg')&&dl.blob.type.startsWith('image/svg+xml'));
  const text=await dl.blob.text();
  const doc=new w.DOMParser().parseFromString(text,'image/svg+xml');
  assert.equal(doc.documentElement.localName,'svg');
  assert.ok(!doc.querySelector('parsererror,script,image,use,text,foreignObject,rect'));
  assert.ok(!text.includes('data:image'));
  const paths=[...doc.querySelectorAll('path')];
  assert.equal(paths.length,count);
  for(const p of paths){
    const path=p.getAttribute('d');
    assert.match(path,/^M[0-9 .MLQZ]+Z$/);
    assert.ok(path.includes('Q')&&!/NaN|Infinity/.test(path));
    assert.equal(p.getAttribute('fill-rule'),'evenodd');
    assert.ok(+p.getAttribute('opacity')>0&&+p.getAttribute('opacity')<=1);
  }
  return {paths,doc,metadata:JSON.parse(doc.querySelector('metadata').textContent)};
}
async function checkSingle(){
  $('hits').firstElementChild.click();assert.ok(!$('saveGlyph').hidden);
  const n=downloads.length;
  $('saveGlyph').click();await until(()=>downloads.length===n+1,'单字 SVG');
  const {paths,metadata}=await checkSVG(downloads.pop(),1);
  assert.ok(metadata.reference&&metadata.credit.includes('矢量描摹'));
  assert.equal(paths[0].getAttribute('d'),q('#inkLayer path').getAttribute('d'));
  $('back').click();
  return metadata;
}
async function manuscript(){
  await ready();
  if(!$('restoreText').hidden){$('restoreText').click();await ready()}
  const busy=()=>$('importDialog').getAttribute('aria-busy')==='true';
  const finish=async()=>{
    await until(()=>!busy(),'导入等待超时');check();
    assert.ok(!$('impNotice').classList.contains('warn'),$('impNotice').textContent);
  };
  const action=text=>{
    const b=[...d.querySelectorAll('.impActions button')].find(b=>b.textContent===text);
    assert.ok(b,'字帖操作 '+text);b.click();
  };
  const useFile=async file=>{
    Object.defineProperty($('impFile'),'files',{value:[file],configurable:true});
    signal($('impFile'),'change');await finish();
  };
  const initial=$('text').value;
  $('openImport').click();assert.ok($('importDialog').open);
  $('impDemo').click();await finish();
  assert.equal($('impText').value,'天朗氣清\n惠風和暢');
  assert.equal($('impGlyphs').querySelectorAll('img').length,8);
  assert.ok($('impKeep').disabled&&!$('impKeep').checked);
  set('impArtist','王右军');assert.equal($('impArtist').value,'王羲之');
  set('impArtist','试写人','input');set('impName','《书架测试》','input');
  $('impClose').click();assert.ok(!$('impAsk').hidden);$('impNo').click();
  $('impGlyphs').querySelector('[data-cell="1-2"]').click();
  $('impSkip').click();assert.match($('impText').value,/惠風·暢/);
  set('impReading','和');assert.match($('impText').value,/惠風和暢/);
  $('impRotate').click();assert.equal($('impImage').width,1024);
  for(let i=0;i<3;i++)$('impRotate').click();
  $('impRedo').click();$('impUndo').click();
  assert.equal($('impImage').width,576);
  $('impSave').click();await finish();await ready();
  assert.equal($('text').value,initial);assert.ok(!$('impBooks').hidden);
  const first=q('.mineItem').dataset.key;
  set('impFind','外帖','input');assert.ok(!q('.mineItem'));
  set('impFind','试写人 天朗','input');assert.ok(q('.mineItem'));
  action('导出备份');await finish();
  const {blob,name}=downloads.at(-1);assert.ok(name.endsWith('.jizi.json'));
  const json=await blob.text(),backup=JSON.parse(json);
  assert.equal(backup.book.pages[0].boxes[1].length,4);
  action('试写');await ready();
  assert.equal($('selection').dataset.key,first);assert.equal($('artist').textContent,'试写人');
  assert.match($('coverage').textContent,/8 \/ 8/);
  assert.equal($('inkLayer').children.length,8);
  assert.equal((await checkSingle()).artist,'试写人');
  $('restoreText').click();await ready();assert.equal($('text').value,initial);
  $('samples').click();set('exampleSearch','自录 试写人','input');
  assert.equal(d.querySelectorAll('.exampleRow').length,1);
  q('.exampleRow').click();await ready();
  assert.equal($('selection').dataset.key,first);
  $('restoreText').click();await ready();
  set('script','隶书');await ready();
  $('openImport').click();$('impMine').click();await finish();
  action('用于题字');await ready();
  assert.equal($('selection').dataset.key,first);assert.equal($('text').value,initial);
  assert.equal($('bodyStyle').textContent,'行书');
  input('天朗气清');await ready();assert.match($('coverage').textContent,/4 \/ 4/);
  search('自录 试写人');assert.equal(q('.bookRow').dataset.key,first);
  $('openImport').click();$('impMine').click();await finish();
  action('校订');await finish();
  set('impName','八字习作','input');
  $('impGlyphs').querySelector('[data-cell="0-1"]').click();
  $('impSkip').click();$('impSave').click();await finish();await ready();
  assert.equal(q('.mineItem').dataset.key,first);assert.match(q('.mineItem').textContent,/7 字/);
  assert.match($('coverage').textContent,/3 \/ 4/);
  $('impMore').click();
  const bad=JSON.parse(json);bad.book.pages[0].w++;
  const invalid=new w.File([JSON.stringify(bad)],name,{type:'application/json'});
  Object.defineProperty($('impFile'),'files',{value:[invalid],configurable:true});
  signal($('impFile'),'change');await until(()=>!busy(),'损坏的备份');
  assert.ok(!$('impStart').hidden);
  assert.match($('impNotice').textContent,/尺寸不符/);
  assert.equal($('impTotal').textContent,'1');
  await useFile(new w.File([json],name,{type:'application/json'}));
  assert.equal($('impText').value,'天朗氣清\n惠風和暢');
  set('impArtist','另一人','input');set('impScript','','input');
  $('impSave').click();await until(()=>!busy(),'检测书体');
  assert.match($('impNotice').textContent,/请选择.*书体/);
  set('impScript','行书','input');
  set('impText','','input');$('impSave').click();await until(()=>!busy(),'检测释文');
  assert.match($('impNotice').textContent,/汉字释文/);
  set('impText','天朗氣清\n惠風和暢','input');$('impSave').click();await finish();await ready();
  assert.equal(d.querySelectorAll('.mineItem').length,2);
  assert.match($('coverage').textContent,/3 \/ 4/);
  action('移除');$('impNo').click();assert.equal(d.querySelectorAll('.mineItem').length,2);
  for(let i=0;i<2;i++){action('移除');$('impYes').click();await finish();await ready()}
  assert.ok(!q('.mineItem'));
  $('impMore').click();
  const two=JSON.parse(json);two.book.pages.push(structuredClone(two.book.pages[0]));
  await useFile(new w.File([JSON.stringify(two)],name,{type:'application/json'}));
  $('impBatchOpen').click();await finish();
  set('batchText','天地玄黄','input');assert.ok($('batchApply').disabled);
  $('batchGrid').click();set('batchChars','4','input');set('batchBands','2','input');
  set('batchText','天朗氣清惠風和暢天朗氣清惠風和暢','input');
  assert.ok(!$('batchApply').disabled);$('batchApply').click();await finish();
  $('impNext').click();await finish();
  assert.equal($('impText').value,'天朗氣清\n惠風和暢');
  assert.equal($('impPages').value,'2');
  $('impOmit').click();$('impYes').click();await finish();
  assert.equal($('impPages').options.length,1);
  $('impClose').click();$('impYes').click();assert.ok(!$('importDialog').open);
  assert.equal($('selection').dataset.key,'auto');
  search('自录');assert.ok(!q('.bookRow[data-key^="local-"]'));
  check();
  console.log('通过 · 试录、修框、检索、还原题字、校订、异常备份、恢复、批填、缺项、取消与移除');
}

async function exercise(){
  await ready();
  const entries=require('./works.json');
  const count=7310+entries.flatMap(b=>b.pages.flatMap(p=>p.columns)).reduce((n,c)=>n+c.text.replaceAll('·','').length-(c.skip?.length||0),0);
  search('');
  const full=!!q('.bookRow[data-key=zhao]');
  const opening=$('text').value;
  assert.ok($('preferMi').checked&&!$('miChoice').hidden);
  assert.ok($('rhythm').checked);
  assert.match($('artist').textContent,/米芾/);
  assert.match($('title').textContent,/蜀素帖/);
  const menu=()=>new Map([...$('script').options].map(o=>[o.value,o.textContent]));
  assert.match(menu().get('行书'),/已齐/);
  assert.match(menu().get('auto'),/行书.*已齐/);
  const firstScale=q('#inkLayer path').getAttribute('transform');
  $('rhythm').click();await ready();
  assert.notEqual(q('#inkLayer path').getAttribute('transform'),firstScale);
  $('rhythm').click();await ready();assert.equal(q('#inkLayer path').getAttribute('transform'),firstScale);
  input('清风，明月。𪚥𪚥');await ready();
  const counts=menu();
  assert.match(counts.get('行书'),/缺 2 字/);
  assert.match($('alert').textContent,/缺 2 字/);
  assert.equal($('alert').querySelectorAll('button').length,1);
  for(const [script,label] of counts){
    const missing=Number(label.match(/缺 (\d+) 字/)?.[1]||0);
    set('script',script);await ready();
    assert.equal($('inkLayer').childElementCount,6-missing,label);
    assert.equal(menu().get(script),label);
  }
  set('script','行书');await ready();selectBook('shusu');await ready();
  q('[data-mode=strict]').click();await ready();
  assert.ok($('miChoice').hidden);
  assert.equal(6-$('inkLayer').childElementCount,Number(menu().get('行书').match(/缺 (\d+) 字/)[1]));
  $('clearFilters').click();await ready();
  q('[data-mode=script]').click();await ready();
  input('床前明月光，疑是地上霜。举头望明月，低头思故乡。');await ready();
  assert.match(menu().get('行书'),/已齐/);
  input('床前明月光，疑是地上霜。举头望明月，低头思故乡。玉壶光转。');await ready();
  assert.match(menu().get('行书'),/缺 1 字/);
  if(full){
    $('useStyles').click();await ready();
    assert.match(menu().get('行书'),/已齐/);
    $('useStyles').click();await ready();
  }
  $('clear').click();await ready();
  assert.ok([...menu().values()].every(x=>!x.includes('缺')&&!x.includes('已齐')));
  input(opening);await ready();$('preferMi').click();await ready();search('');
  assert.equal($('preferMi').checked,false);
  console.log('通过 · 默认米芾、随帖调距、同体补字、书体菜单预报与切换结果逐项一致');
  assert.equal($('count').textContent,'16 字');
  assert.match($('coverage').textContent,/16 \/ 16/);
  assert.equal($('hits').children.length,16);
  assert.ok($('vector').checked);
  assert.equal($('inkLayer').children.length,16);
  assert.ok((await checkSingle()).artist==='赵孟頫');
  const live=q('#inkLayer path'),baseWidth=$('view').width;
  for(let i=0;i<9;i++)$('more').click();
  assert.equal($('zoom').textContent,'600%');
  assert.equal(live,q('#inkLayer path'),'放大时保持原始矢量路径');
  $('vector').click();await ready();
  assert.ok(!$('inkLayer').children.length&&$('view').width>baseWidth);
  $('fit').click();await tick(120);await ready();
  assert.equal($('view').width,baseWidth);
  $('reset').click();await ready();
  assert.ok($('vector').checked&&$('inkLayer').children.length===16);
  console.log('通过 · 默认矢量、单字 SVG、放大到 600%、原图对照和复位');
  assert.equal(hitsInList().length,14+entries.length+(full?15:0));
  assert.equal($('bodyStyle').textContent,'行楷');
  assert.equal($('artist').textContent,'赵孟頫');
  assert.ok($('script').options.length>=9);
  assert.ok(!q('#family')&&!q('#supplement'));
  assert.equal(q('[data-mode=script]').getAttribute('aria-pressed'),'true');
  assert.ok($('styleOption').hidden&&!$('useStyles').checked);
  assert.equal(parseInt($('sampleCount').textContent),full?1304:1080);
  const initialText=$('text').value;
  $('toggleBooks').click();
  input('床前明月光，疑是地上霜。举头望明月，低头思故乡。');await ready();
  assert.ok($('alert').hidden);
  $('hits').children[10].click();assert.match($('origin').textContent,/行书赤壁二赋/);$('back').click();
  input($('text').value+'玉壶光转。');await ready();
  assert.match($('note').textContent,/同体跨书家借入 3 字 · 缺 1 字/);
  assert.match($('artist').textContent,/主帖.*赵孟頫/);
  assert.equal($('bodyStyle').textContent,'行书');
  assert.deepEqual([...d.querySelectorAll('#alert button')].map(el=>el.textContent),['壶']);
  $('hits').children[0].click();
  assert.match($('which').textContent,/同书体借字/);
  assert.match($('origin').textContent,/汪士慎 · 行书/);$('back').click();
  $('showList').click();assert.match($('dcontent').textContent,/汪士慎.*同体借字/);$('close').click();
  assert.equal($('styleOption').hidden,!full);
  if(full){
    assert.match($('styleCount').textContent,/行书补 1 字，未核定原帖/);
    $('useStyles').click();await ready();
    assert.ok($('alert').hidden);
    assert.match($('note').textContent,/同体字库补入 1 字/);
    $('hits').children[21].click();assert.match($('which').textContent,/同体字库补字/);
    assert.match($('origin').textContent,/行书 · 字库/);$('back').click();
    assert.ok($('inkLayer').children.length>0);
    $('export').click();assert.match($('dcontent').textContent,/行书字库，未核定原帖/);
    const saveEvidence=[...d.querySelectorAll('.buttonRow button')].at(-1);
    saveEvidence.click();await until(()=>downloads.length===1,'补字清单');
    const proof=JSON.parse(await downloads.shift().blob.text());
    assert.equal(proof.scope,'script');assert.equal(proof.counts.style,1);
    assert.equal(proof.counts.peer,3);assert.equal(proof.characters[0].artist,'汪士慎');
    assert.ok(proof.characters.every(c=>c.script==='行书'));$('close').click();
    set('script','行书');input('一鹤凌云舞');await ready();
    const width=i=>parseFloat($('hits').children[i].style.width);
    const lastTransform=()=>$('inkLayer').children[4].getAttribute('transform');
    const lastScale=()=>Number(lastTransform().match(/scale\(([\d.]+)/)[1]);
    const original=width(4),auto=lastScale();
    assert.ok(original>=width(1)*.84&&original<width(3));
    $('export').click();q('.buttonRow button').click();
    await until(()=>downloads.length===1,'自动适配后的整幅 SVG');
    const {metadata,paths}=await checkSVG(downloads.shift(),5);
    const last=metadata.characters[4];
    assert.ok(['peer','other','primary'].includes(last.kind));
    assert.match(last.reference,/^zhaoBi\//);
    assert.ok(Math.abs(last.placed[2]/metadata.width*100-original)<.001);
    assert.equal(paths[4].getAttribute('transform'),lastTransform());
    $('close').click();
    $('hits').children[4].click();set('size',80,'input');await ready();
    // Hit targets include padding on narrow glyphs. Measure the ink itself.
    assert.ok(Math.abs(lastScale()/auto-.8)<.001);
    $('unlock').click();await ready();assert.equal(lastScale(),auto);assert.equal(width(4),original);
    $('back').click();$('clearFilters').click();await ready();
    console.log('通过 · 同列自动适配、手动缩放与恢复、SVG 字身和选框一致');
  }
  if(full){
    $('useStyles').click();await ready();
    input('海上生明月，天涯共此时。');await ready();
    assert.equal($('bodyStyle').textContent,'行楷');assert.match($('whole').textContent,/整篇换.+原帖 9 字＋字库 1 字/);
    set('script','行楷');await ready();assert.ok($('whole').hidden);
    $('clearFilters').click();await ready();$('whole').click();await ready();
    assert.ok($('useStyles').checked&&$('alert').hidden);
    assert.equal($('script').value,$('bodyStyle').textContent);
    $('clearFilters').click();await ready();
    input('床前明月光，疑是地上霜。举头望明月，低头思故乡。玉壶光转。');await ready();
  }
  q('[data-mode=works]').click();await ready();
  assert.match($('note').textContent,/缺 4 字/);
  assert.ok($('styleOption').hidden&&!$('useStyles').checked);
  input(initialText);await ready();search('');
  console.log('通过 · 默认同书体补字、字库开关、借字归属、出处与收紧范围');
  function hitsInList(){return [...d.querySelectorAll('.bookRow')]}
  assert.equal($('toggleBooks').getAttribute('aria-expanded'),'true');
  $('toggleBooks').click();assert.ok($('bookPane').hidden);
  $('toggleBooks').click();assert.ok(!$('bookPane').hidden);
  assert.equal(d.activeElement,$('query'));
  search('王右軍');assert.ok(hitsInList().every(r=>r.textContent.includes('王羲之')));
  search('篆書');assert.ok(hitsInList().length>=4&&hitsInList().every(r=>r.textContent.includes('篆')));
  search('楊沂孫 篆書');
  assert.ok(hitsInList().every(r=>r.textContent.includes('杨沂孙')));
  assert.ok(hitsInList()[0].querySelectorAll('img').length===2);
  key($('query'),'ArrowDown');assert.equal(d.activeElement,hitsInList()[0]);
  key(d.activeElement,'ArrowUp');assert.equal(d.activeElement,$('query'));
  key($('query'),'Escape');assert.ok($('bookPane').hidden);
  assert.equal($('selection').dataset.key,'auto');
  search('𪚥𪚥');assert.equal(hitsInList().length,0);
  assert.match($('bookHits').textContent,/没有找到/);
  search('惠茶領次');assert.equal(hitsInList()[0].dataset.key,'letter');
  key($('query'),'Enter',true);assert.ok(!$('bookPane').hidden);
  key($('query'),'Enter');await ready();
  assert.equal($('selection').dataset.key,'letter');assert.equal($('query').value,'');
  assert.ok($('bookPane').hidden);assert.equal($('bodyStyle').textContent,'行书');
  $('clearFilters').click();await ready();
  if(full){
    set('hand','柳公权');await ready();
    assert.equal($('selection').dataset.key,'liu');
    assert.equal($('artist').textContent,'柳公权款');
    assert.equal($('bodyStyle').textContent,'楷书');
    $('clearFilters').click();await ready();
  }
  set('script','篆书');await ready();
  search('王羲之');assert.equal(hitsInList().length,0);
  q('#bookHits .emptyList button').click();await ready();
  assert.equal($('script').value,'auto');
  assert.ok(hitsInList().some(r=>r.dataset.key==='lanting'));
  key($('query'),'Escape');
  console.log('通过 · 折叠、搜索、繁简、输入法、键盘换帖、解除筛选和字库标识');

  const previous=$('text').value;
  $('samples').click();assert.ok($('modal').open);
  const choices=[...d.querySelectorAll('.exampleRow')];
  assert.equal(choices.length,parseInt($('sampleCount').textContent));
  assert.ok(choices.length>=(full?300:250));
  assert.ok(choices.every(el=>el.querySelector('img')));
  set('exampleSearch','蘇軾','input');
  const su=[...d.querySelectorAll('.exampleRow small')];
  assert.ok(su.length>=20&&su.every(el=>/^苏轼 · (?:行书|草书)/.test(el.textContent)));
  set('exampleSearch','蘇東坡','input');
  assert.equal(d.querySelectorAll('.exampleRow').length,su.length);
  set('exampleSearch','蘇東坡 四字','input');
  const four=[...d.querySelectorAll('.exampleRow strong')];
  const chars=el=>Array.from(el.textContent).filter(ch=>/\p{Script=Han}/u.test(ch)).length;
  assert.ok(four.length>0&&four.every(el=>chars(el)===4));
  set('exampleSearch','苏轼4字','input');
  assert.equal(d.querySelectorAll('.exampleRow').length,four.length);
  set('exampleSearch','長段','input');
  const long=[...d.querySelectorAll('.exampleRow strong')];
  assert.ok(long.length>=(full?100:25)&&long.every(el=>chars(el)>=20));
  if(full){
    set('exampleSearch','定风波','input');
    assert.match(q('.exampleRow small').textContent,/整篇字库.*题句取自苏轼《定风波》/);
  }
  set('exampleSearch','篆書','input');
  assert.ok(d.querySelectorAll('.exampleRow').length>=4);
  set('exampleSearch','萬物不平','input');q('.exampleRow').click();await ready();
  assert.equal($('artist').textContent,'赵之谦');assert.equal($('bodyStyle').textContent,'篆书');
  assert.ok(!$('restoreText').hidden);
  $('samples').click();assert.equal($('exampleScope').checked,true);
  assert.ok([...d.querySelectorAll('.exampleRow')].every(row=>row.textContent.includes('赵之谦')));
  $('exampleScope').click();assert.equal($('exampleScope').checked,false);
  set('exampleSearch','𪚥','input');assert.match($('exampleList').textContent,/没有/);
  set('exampleSearch','蘭亭','input');q('.exampleRow').click();await ready();
  assert.equal($('artist').textContent,'王羲之');
  $('restoreText').click();await ready();
  assert.equal($('text').value,previous);
  assert.equal($('selection').dataset.key,'auto');assert.ok($('restoreText').hidden);
  sample(7);await ready();
  assert.equal($('text').value,'山茶花');
  $('hits').children[1].click();
  assert.equal($('mainTools').hidden,true);
  assert.ok($('glyphTitle').textContent.includes('茶'));
  assert.match($('origin').textContent,/惠茶/);
  assert.ok(q('#origin img').src.startsWith('data:image/jpeg'));
  q('#origin button').click();assert.ok($('modal').open);
  assert.ok(q('#dcontent img').src.startsWith('data:image/jpeg'));
  $('close').click();
  $('prev').click();assert.match($('glyphTitle').textContent,/山/);
  const mountains=[...$('choices').children];
  assert.ok(mountains.length>=5);
  assert.ok(mountains.slice(0,5).every(b=>/尺牍（八|尺牍（十）/.test(b.title)));
  assert.ok(mountains.every(b=>b.title.includes('赵孟頫 · 行书')));
  assert.match($('which').textContent,/同册同体/);
  assert.match($('note').textContent,/同册借入 1 字/);
  mountains[0].click();await ready();
  assert.match($('which').textContent,/已选定/);
  $('next').click();assert.match($('glyphTitle').textContent,/茶/);
  $('back').click();
  assert.ok(!$('mainTools').hidden);
  console.log('通过 · 可搜索例句、试写还原、击字、原行');

  input('江上清风，水光接天。');await ready();
  const first=$('hits').firstElementChild;
  first.click();assert.ok($('choices').children.length>1);
  const oldWidth=parseFloat(first.style.width);
  set('size',135,'input');await ready();
  assert.ok(parseFloat($('hits').firstElementChild.style.width)>oldWidth);
  set('moveX',15,'input');set('moveY',12,'input');await ready();
  $('choices').children[1].click();await ready();
  assert.match($('which').textContent,/已选定/);
  $('back').click();
  input('江上清风。水光接天。山');await ready();
  $('hits').children[0].click();
  assert.match($('which').textContent,/已选定/);
  assert.equal($('size').value,'135');
  $('unlock').click();await ready();
  assert.equal($('size').value,'100');
  $('back').click();
  if(full){
    selectBook('zhao');await ready();input('松风');await ready();$('hits').children[0].click();
    assert.equal($('otherForms').hidden,false);
    $('alternatives').firstElementChild.click();await ready();
    assert.match($('glyphTitle').textContent,/鬆/);
    $('back').click();
    $('clearFilters').click();await ready();
  }
  $('more').click();assert.equal($('zoom').textContent,'125%');
  $('fit').click();assert.equal($('zoom').textContent,'100%');
  $('guide').click();await ready();assert.equal($('guide').getAttribute('aria-pressed'),'true');
  set('breaks','flow');set('limit','3');set('tracking',-12,'input');set('gutter',142,'input');set('margin',68,'input');
  $('center').click();await ready();$('reset').click();await ready();
  assert.equal($('guide').getAttribute('aria-pressed'),'false');
  assert.equal($('tracking').value,'0');
  console.log('通过 · 换字、字义、微调、保留锁定、缩放、章法');

  input('江茶畅你𪚥');await ready();selectBook('chibi');await ready();
  q('[data-mode=strict]').click();await ready();assert.match($('note').textContent,/缺 4 字/);
  q('[data-mode=works]').click();await ready();assert.match($('note').textContent,/缺 4 字/);
  $('hits').children[1].click();
  assert.match($('origin').textContent,/赵孟頫的行楷原帖/);
  assert.equal($('choices').children.length,0);$('back').click();
  selectBook('letter');await ready();
  assert.match($('note').textContent,/缺 3 字/);
  assert.equal($('bodyStyle').textContent,'行书');
  $('hits').children[0].click();
  assert.ok([...$('choices').children].every(b=>b.title.includes('赵孟頫 · 行书')));
  $('back').click();
  set('hand','王羲之');await ready();
  assert.equal($('selection').dataset.key,'auto');
  assert.equal($('artist').textContent,'王羲之');
  assert.ok(q('#script option[value="草书"]').disabled);
  search('');assert.equal(q('.bookRow[data-key=letter]'),null);$('toggleBooks').click();
  assert.match($('note').textContent,/缺 4 字/);
  if(full){
    assert.ok(!$('whole').hidden);$('whole').click();await ready();
    assert.equal($('selection').dataset.key,'wang');
    assert.match($('note').textContent,/字库 4 字/);
    assert.ok($('mode').hidden);
    $('hits').children[3].click();assert.match($('origin').textContent,/王羲之款行书/);
    $('back').click();
  }
  $('showList').click();
  assert.equal(d.querySelectorAll('.originRow').length,5);
  q('.originRow').click();assert.equal($('modal').open,false);
  $('back').click();$('sources').click();
  assert.match($('dcontent').textContent,/自动择帖默认优先米芾.*蜀素帖/);
  assert.ok($('dcontent').textContent.includes(count.toLocaleString('zh-CN')));
  set('sourceSearch','趙之謙 篆書','input');
  assert.ok(d.querySelectorAll('.sourceEntry').length>=1);
  q('.sourceEntry summary').click();assert.ok(q('.sourceEntry').open);
  assert.ok(q('.sourceEntry a').href.startsWith('https://digitalarchive.npm.gov.tw/'));
  $('close').click();
  $('export').click();assert.match($('dcontent').textContent,/处缺字/);
  $('close').click();
  $('clearFilters').click();await ready();
  input('天地玄黄');await ready();
  for(const [script,artist,name] of [['章草','赵雍','草书千文'],['行草','赵孟頫','行草书千字文']]){
    set('script',script);await ready();
    assert.equal($('bodyStyle').textContent,script);
    assert.equal($('artist').textContent,artist);
    assert.ok($('title').textContent.includes(name));
    assert.ok($('whole').hidden);
  }
  set('script','隶书');await ready();input('清风著书');await ready();
  assert.equal($('bodyStyle').textContent,'隶书');
  assert.match($('note').textContent,/同书家同书体借入 2 字/);
  assert.equal($('artist').textContent,'何绍基');
  q('[data-mode=strict]').click();await ready();
  assert.match($('note').textContent,/缺 2 字/);
  q('[data-mode=works]').click();await ready();$('clearFilters').click();await ready();
  input('𪚥');await ready();assert.match($('title').textContent,/未找到/);
  $('export').click();assert.equal(d.querySelectorAll('.buttonRow button').length,1);$('close').click();
  if(full){
    input('床前明月光，疑是地上霜。举头望明月，低头思故乡。');await ready();
    assert.match($('note').textContent,/本帖 11 字 · 同书家同书体借入 6 字 · 缺 3 字/);
    assert.equal($('bodyStyle').textContent,'行书');
    assert.deepEqual([...d.querySelectorAll('#alert button')].map(el=>el.textContent),['床','低','乡']);
    assert.equal($('artist').textContent,'赵孟頫');
    assert.match($('whole').textContent,/赵孟頫款楷书字库 · 20\/20/);
    $('whole').click();await ready();
    assert.equal($('title').textContent,'整篇字库');
    assert.equal($('bodyStyle').textContent,'楷书');
    assert.equal($('artist').textContent,'赵孟頫款');
    assert.match($('note').textContent,/字库 20 字/);
    $('clearFilters').click();await ready();
    set('script','行草');await ready();assert.ok($('whole').hidden);
    $('clearFilters').click();await ready();
  }
  $('clear').click();await ready();
  assert.ok($('export').disabled&&$('showList').disabled&&!$('empty').hidden);
  input('月'.repeat(1601));await tick(175);
  assert.ok(!$('error').hidden&&$('export').disabled);
  assert.equal($('text').value.length,1601);
  $('clear').click();await ready();
  console.log('通过 · 取字范围、同书家、缺字、空输入与超长保护');

  input('江茶');await ready();selectBook('chibi');await ready();
  $('export').click();
  const partial=[...d.querySelectorAll('.buttonRow button')];
  assert.equal(partial.length,4);
  partial[0].click();await until(()=>downloads.length===1,'部分缺字 SVG');
  const part=await checkSVG(downloads.shift(),1);
  assert.equal(part.metadata.characters[1].source,'缺字');
  partial[2].click();await until(()=>downloads.length===1,'部分缺字透明图');
  partial[3].click();await until(()=>downloads.length===2,'部分缺字清单');
  const [png,listing]=downloads.splice(0);
  const parsed=JSON.parse(await listing.blob.text());
  assert.equal(parsed.script,'行楷');
  assert.equal(parsed.artist,'赵孟頫');
  assert.deepEqual(parsed.characters.map(c=>c.kind),['primary','missing']);
  assert.equal(parsed.characters[1].source,'缺字');
  const im=await loadImage(Buffer.from(await png.blob.arrayBuffer()));
  const px=createCanvas(im.width,im.height).getContext('2d');px.drawImage(im,0,0);
  for(const c of parsed.characters){
    const [x,y,w,h]=c.placed.map(n=>Math.round(n*4));
    const data=px.getImageData(x,y,w,h).data;
    assert.equal(data.some((v,i)=>i%4===3&&v>0),c.kind==='primary');
  }
  $('close').click();$('clearFilters').click();await ready();
  console.log('通过 · 缺字区域透明、出处清单注明缺字，行楷不借行书');
  selectBook('auto');
  sample(0);await ready();
  $('guide').click();await ready();
  const before=canvas($('view'));
  $('export').click();
  const buttons=[...d.querySelectorAll('.buttonRow button')];
  assert.equal(buttons.length,4);
  for(const [i,b] of buttons.entries()){
    b.click();await until(()=>downloads.length===i+1,'导出失败 '+$('dcontent').textContent);
  }
  const [vector,paper,alpha,report]=downloads;
  assert.ok(alpha.name.endsWith('-透明.png'));
  const proof=JSON.parse(await report.blob.text());
  assert.equal(proof.characters.length,16);
  const {paths,doc,metadata}=await checkSVG(vector,16);
  assert.equal(new Set(paths.map(p=>p.id)).size,16);
  assert.equal(doc.querySelectorAll('g').length,new Set(proof.characters.map(p=>p.column)).size);
  assert.deepEqual(metadata.characters.map(c=>c.reference),proof.characters.map(c=>c.reference));
  const preview=[...$('inkLayer').children];
  for(const [i,path] of paths.entries()){
    for(const a of ['d','transform','opacity'])
      assert.equal(path.getAttribute(a),preview[i].getAttribute(a));
  }
  assert.equal(doc.documentElement.getAttribute('viewBox'),$('inkLayer').getAttribute('viewBox'));
  console.log('通过 · SVG 按列分组，字形、位置、透明度和预览一致');
  assert.ok(proof.characters.every(c=>c.artist==='赵孟頫'&&c.script==='行楷'));
  for(const [index,dl] of [paper,alpha].entries()){
    const bytes=Buffer.from(await dl.blob.arrayBuffer());
    assert.ok(bytes.includes('iTXtSource'));
    assert.ok(bytes.includes('國立故宮博物院'));
    const img=await loadImage(bytes);
    assert.equal(img.width,proof.width*4);assert.equal(img.height,proof.height*4);
    assert.ok(img.width>before.width);
    const ctx=createCanvas(img.width,img.height).getContext('2d');
    ctx.drawImage(img,0,0);assert.equal(ctx.getImageData(0,0,1,1).data[3],index?0:255);
    if(index){
      for(const {placed:[x,y,w,h]} of proof.characters){
        const p=ctx.getImageData(Math.round(x*4),Math.round(y*4),Math.round(w*4),Math.round(h*4)).data;
        assert.ok(p.some((v,i)=>i%4===3&&v>160));
      }
      const margin=ctx.getImageData(0,0,img.width,180).data;
      assert.ok(!margin.some(v=>v),'上边距混入行轴');
    }
  }
  $('close').click();q('[data-paper=clear]').click();await ready();
  assert.ok($('sheet').classList.contains('transparent'));
  $('export').click();assert.equal(d.querySelectorAll('.buttonRow button').length,3);
  $('close').click();check();
  console.log('通过 · 纸本、透明 PNG、16 个墨迹区域、无行轴导出、署名与清单');
}
const ui={w,d,$,q,input,set,signal,ready,check,until,downloads};
const run=fillOnly?scenario.fill(ui,oldShelf.ink):studioOnly?scenario.flow(ui):
  (process.argv.includes('--import')?Promise.resolve():exercise()).then(manuscript);
run.catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
