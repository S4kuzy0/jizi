'use strict';
// node --test test.cjs. The published packs are sufficient, no npm install.
const test=require('node:test'),assert=require('node:assert/strict');
const {crc32,inflateSync}=require('node:zlib');
const {library,bundle}=require('./build.cjs');
require('./src/compose.js');require('./src/catalog.js');require('./src/examples.js');require('./src/layout.js');require('./src/matching.js');require('./src/vector.js');require('./src/render.js');
const J=globalThis.Jizi,lib=J.library(library());
const plan=(s,options,edits)=>J.compose(lib,s,options,edits);
const coveragePlan=(s,options,edits)=>plan(s,{...options,preferMi:false},edits);
const additions=require('./tools/works.json');
const newCols=additions.flatMap(b=>b.pages.flatMap(p=>p.columns));
const newCount=newCols.reduce((n,c)=>n+c.text.replaceAll('·','').length-(c.skip?.length||0),0);
const defaultText='江上清风，山间明月。\n白露横江，水光接天。';
const tiny=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);

test('原帖和整篇字库分别计数，所有索引都指向带透明度的等大 PNG',()=>{
  const real=[...lib.byId.values()].filter(g=>g.real);
  assert.equal(real.length,7310+newCount);
  assert.equal(lib.byId.size-real.length,104145);
  assert.equal(lib.works.length,14+additions.length);
  assert.equal(lib.works.reduce((n,w)=>n+w.lines.length,0),750+newCols.length);
  for(const g of lib.byId.values()){
    assert.equal(g.m.length,23);
    assert.ok(g.m.every(n=>Number.isFinite(n)&&n>=0&&n<=100));
    assert.ok(g.w>0&&g.h>0);
    if(g.real){
      assert.equal(g.src[5][g.order-1],g.ch,g.id);
      assert.ok(g.y>=g.src[3]&&g.y+g.h<=g.src[4],g.id);
      assert.ok(g.src[6].startsWith('/9j/'));
    }else assert.equal(g.src,null);
    const b=Buffer.from(g.png,'base64');
    assert.equal(b.readUInt32BE(0),0x89504e47);
    assert.equal(b.readUInt32BE(16),g.w);
    assert.equal(b.readUInt32BE(20),g.h);
    assert.ok(b.includes('tRNS'));
    let images=0;
    for(let at=8;at<b.length;){
      const n=b.readUInt32BE(at),type=b.toString('ascii',at+4,at+8);
      const data=b.subarray(at+4,at+8+n);
      assert.equal(crc32(data),b.readUInt32BE(at+8+n),g.id+' '+type);
      if(type==='IDAT'){
        const decoded=inflateSync(data.subarray(4));
        assert.equal(decoded.length,(1+Math.ceil(g.w*b[24]/8))*g.h);
        assert.ok(decoded.some(v=>v!==0),g.id);
        images++;
      }
      at+=n+12;
    }
    assert.equal(images,1);
    assert.equal(b.toString('ascii',b.length-8,b.length-4),'IEND');
  }
});
test('自动优先米芾，按全句选择原帖，手选字帖、书家和书体先于偏好',()=>{
  const p=plan(defaultText);
  assert.equal(p.main.key,'shusu');
  assert.equal(p.main.artist,'米芾');
  assert.equal(p.stats.missing,0);assert.ok(p.stats.primary>=10);
  assert.ok(p.tokens.every(t=>t.g.real&&t.g.book.script==='行书'));
  assert.equal(plan(defaultText,{preferMi:false}).main.key,'chibi');
  assert.equal(plan(defaultText,{book:'chibi'}).main.key,'chibi');
  assert.equal(plan(defaultText,{artist:'赵孟頫'}).main.artist,'赵孟頫');
  assert.equal(plan('上有黄庭',{script:'楷书'}).main.script,'楷书');
  const grass=plan('崇德郡君',{script:'草书'});
  assert.equal(grass.main.key,'miChong');
  assert.ok(grass.tokens.every(t=>!t.g||t.g.book.script==='草书'));
  const letter=lib.works.find(b=>b.key==='miRiceLetter');
  if(letter){
    const msg=plan('丹阳米甚贵');
    assert.equal(msg.main.key,letter.key);
    const borrowed=plan('山清气爽丹阳米甚贵',{book:'shusu'});
    const glyphs=J.layout(borrowed).items.filter(p=>p.g?.book===letter);
    assert.ok(glyphs.length>0);
    assert.ok(Math.max(...glyphs.map(p=>p.h))>60);
  }
  const absent=[...lib.lookup].find(([,rows])=>rows.some(g=>g.real)&&!rows.some(g=>g.real&&g.book.artist==='米芾'));
  const ordinary=plan(absent[0]);
  assert.notEqual(ordinary.main.artist,'米芾');
  assert.equal(ordinary.main.key,plan(absent[0],{preferMi:false}).main.key);
});

test('逐书体缺字预报按字位计数，切换后的范围、主帖和字库补缺一致',()=>{
  const sample='明月，明月。發髮云，風𪚥𪚥！';
  for(const settings of [{},{mode:'strict'},{mode:'works'},{useStyles:true},
    {artist:'赵孟頫'},{book:'shusu',mode:'strict'},{preferMi:false},{book:'wang',useStyles:true}]){
    const p=plan(sample,settings);
    const scripts=new Set(lib.books.filter(b=>!settings.artist||settings.artist===b.artist).map(b=>b.script));
    assert.equal(p.scriptCounts.size,scripts.size+1);
    for(const [script,{book,missing}] of p.scriptCounts){
      const opts={...settings,script};
      if(opts.book&&script!=='auto'&&script!==p.main.script)delete opts.book;
      const next=plan(sample,opts);
      assert.equal(next.main?.key,book.key,script);
      assert.equal(next.stats.missing,missing,script+' '+JSON.stringify(settings));
      assert.ok(missing>=2&&missing<=p.tokens.length);
    }
  }
  assert.equal(plan('，。').scriptCounts.size,0);
  assert.equal(plan('𪚥，𪚥').scriptCounts.get('行书').missing,2);
});

test('随帖调距收拢等长列尾，保留连写、长短句和手调位置',()=>{
  const s='空山新雨后，天气晚来秋。明月松间照，清泉石上流。';
  const p=plan(s),natural=J.layout(p),fixed=J.layout(p,{rhythm:false});
  const spread=l=>Math.max(...l.columns.map(c=>c.maxY))-Math.min(...l.columns.map(c=>c.maxY));
  assert.ok(spread(natural)<spread(fixed)*.65);
  assert.ok(natural.axes[0]-natural.axes[1]<fixed.axes[0]-fixed.axes[1]);
  checkPlacement(natural);
  const l=J.layout(plan('山清气爽九秋天，黄菊红茱满泛船。'));
  for(const [i,a] of l.items.entries())if(a.t.linked){
    const b=l.items[i-1];
    tiny(a.x-b.x,(a.g.x-b.g.x)*a.k);tiny(a.y-b.y,(a.g.y-b.g.y)*a.k);
  }
  // A full original line has no adjustable joins. Its companion can
  // approach it without splitting the original or changing its scale.
  const pair=plan('六艺俱全美丈夫，画堂终日醉相呼。');
  const paired=J.layout(pair),loose=J.layout(pair,{rhythm:false});
  assert.ok(pair.columns[0].slice(1).every(t=>t.linked));
  assert.ok(spread(paired)<spread(loose));
  for(let i=0;i<pair.columns[0].length;i++){
    tiny(paired.items[i].y,loose.items[i].y);tiny(paired.items[i].k,loose.items[i].k);
  }
  const short=J.layout(plan('山清气爽九秋天，明月。'));
  assert.ok(short.columns[0].maxY>short.columns[1].maxY*2);
  const manual=J.layout(p,{}, {4:{y:22}});
  tiny(manual.items[4].y-natural.items[4].y,22);
  const resized=J.layout(p,{}, {4:{size:1.27}});
  for(const [i,o] of natural.items.entries())if(i!==4){
    tiny(manual.items[i].y,o.y);tiny(resized.items[i].y,o.y);
  }
  checkPlacement(manual);
});

test('关闭米芾优先后按整段覆盖择帖，各件作品的原句均能取全',()=>{
  for(const [key,s] of [
    ['chibi',defaultText],['luoshen','翩若惊鸿，婉若游龙。'],
    ['qian','律吕调阳，云腾致雨。'],['yong','天地玄黄，宇宙洪荒。日月盈昃，辰宿列张。'],
    ['shitie','时复南窗下，静看云卷舒。'],['shusu','山清气爽九秋天，黄菊红茱满泛船。'],['letter','惠茶领次知感'],
    ['lanting','天朗气清，惠风和畅。'],['letter2','春深犹寒，山中当益甚。'],
    ['letter8','山深林密，地多阴湿。'],['letter10','慈悲就山中默加观想。'],
    ['ting','上有黄庭，下有关元。'],['xi','民歌德惠，穆如清风。'],
    ['lian','闭关难谢人求赋，列架刚容自著书。'],
    ['lanting','永和九年，岁在癸丑。暮春之初，会于会稽山阴之兰亭。']
  ]){
    const p=coveragePlan(s);
    assert.equal(p.main.key,key,s);
    assert.equal(p.stats.primary,p.tokens.length);
    assert.ok(p.stats.links>0);
    assert.ok(p.tokens.every(t=>t.g.book===p.main));
  }
  assert.deepEqual(coveragePlan(defaultText).stats,{primary:16,other:0,peer:0,style:0,missing:0,links:10});
  const t=coveragePlan('山茶花',{mode:'works'});
  assert.equal(t.stats.primary,2);
  assert.equal(t.stats.other,1);
  assert.ok(t.tokens.every(t=>t.g?.book.artist==='赵孟頫'));
  assert.equal(t.tokens[1].g.book.key,'letter');
  assert.match(t.tokens[1].g.src[5],/惠茶/);
});
test('同册仍须同体，行书可取七、八、十札，不能混入二札的草书',()=>{
  const p=coveragePlan('山茶花');
  assert.equal(p.main.key,'letter');
  assert.ok(p.tokens.every(t=>t.g?.book.album==='故書000253'&&t.g.book.script==='行书'));
  const first=p.tokens[0];
  const local=b=>['letter8','letter10'].includes(b.book.key);
  assert.ok(first.allowed.includes(first.g));
  assert.equal(first.g.book.key,'letter7');
  // Keep both of the previously preferred letters selectable under the same scope.
  for(const key of ['letter8','letter10']){
    const pick=first.allowed.find(g=>g.book.key===key);
    assert.ok(pick);
    const pinned=coveragePlan(p.tokens.map(t=>t.ch).join(''),{},{0:{id:pick.id}});
    assert.equal(pinned.tokens[0].g,pick);
  }
  const entries=J.evidence(p,J.layout(p)).characters;
  assert.deepEqual(entries.map(c=>c.sameAlbum),[true,false,false]);
  assert.ok(entries.every(c=>c.album==='故書000253'));
  assert.equal(first.allowed.filter(local).length,5);
  assert.ok(first.allowed.slice(0,5).every(local));
  const grass=lib.lookup.get('山').find(g=>g.book.key==='letter2');
  assert.ok(grass&&!first.allowed.includes(grass));
  assert.equal(coveragePlan('山茶花',{},{0:{id:grass.id}}).tokens[0].g.id,first.g.id);
  const pinned=coveragePlan('山茶花',{book:'letter2',mode:'works'});
  assert.equal(pinned.tokens[0].g,grass);
  assert.equal(pinned.stats.missing,2);
  assert.equal(coveragePlan('山茶花',{book:'letter',mode:'strict'}).stats.missing,1);
  const borrowed=coveragePlan('山',{book:'letter'});
  assert.equal(J.evidence(borrowed,J.layout(borrowed)).main,borrowed.main.name);
});
test('苏轼两帖可以同体互补，刘墉不同书体、颜真卿字库均不得串入',()=>{
  const p=plan('春江晚景',{book:'hanshi'});
  assert.deepEqual(p.tokens.map(t=>t.g.book.key),['hanshi','hanshi','duhai','duhai']);
  assert.equal(plan('春江晚景',{book:'hanshi',mode:'strict'}).stats.missing,2);
  assert.equal(plan('口訣手授',{book:'liuSmall'}).stats.missing,3);
  assert.equal(plan('千变万化',{book:'liuSmall'}).stats.primary,4);
  assert.equal(plan('于水一方',{book:'shiGu'}).stats.primary,4);
  assert.equal(plan('疾风劲草',{book:'huangfu'}).stats.primary,4);
  assert.equal(plan('阶庭兰玉',{book:'jiZhi'}).stats.primary,4);
  assert.equal(plan('阶庭兰玉天',{book:'jiZhi',mode:'works'}).stats.missing,1);
});

test('按覆盖择帖时同书体补字，先同册、同书家，最后同体跨书家。开启字库只补空位',()=>{
  const text='床前明月光，疑是地上霜。举头望明月，低头思故乡。玉壶光转。';
  const narrow=coveragePlan(text,{mode:'works'}),normal=coveragePlan(text),filled=coveragePlan(text,{useStyles:true});
  assert.equal(normal.mode,'script');
  assert.equal(normal.main.script,'行书');
  assert.equal(narrow.stats.missing,4);
  assert.equal(normal.stats.missing,1);
  assert.equal(normal.stats.peer,3);
  assert.equal(normal.stats.style,0);
  assert.equal(normal.offer.count,1);
  assert.equal(normal.tokens.filter(t=>!t.g).map(t=>t.ch).join(''),'壶');
  assert.equal(filled.stats.missing,0);
  assert.equal(filled.stats.style,1);
  assert.equal(filled.main,normal.main);
  assert.equal(filled.supplement,normal.offer.book);
  assert.ok(filled.tokens.every(t=>t.g.book.script==='行书'));
  for(const [i,t] of normal.tokens.entries()){
    assert.ok(t.allowed.every(g=>g.real&&g.book.script==='行书'));
    if(t.g)assert.equal(filled.tokens[i].g,t.g);
    if(t.kind==='peer')assert.ok(t.allowed.every(g=>g.book.artist!==normal.main.artist));
  }
  const rows=J.evidence(filled,J.layout(filled));
  assert.equal(rows.supplement,normal.offer.book.name);
  assert.deepEqual(rows.characters.filter(c=>c.kind==='peer').map(c=>c.input),['床','低','乡']);
  assert.match(rows.characters.find(c=>c.kind==='style').notice,/未核定原帖/);
  assert.match(rows.credit,/同体借入 3 字/);assert.match(rows.credit,/字库补入 1 字/);
  assert.equal(coveragePlan(text,{mode:'works',useStyles:true}).stats.style,0);
  assert.equal(coveragePlan(text,{mode:'strict',useStyles:true}).stats.style,0);
  const other=coveragePlan('山重水复疑无路，柳暗花明又一村。');
  assert.equal(other.stats.missing,0);assert.equal(other.stats.peer,2);
  const auto=coveragePlan('春暖花开'),byHand=coveragePlan('春暖花开',{mode:'works'});
  assert.equal(auto.stats.missing,0);assert.equal(byHand.stats.missing,1);
  const chibi=coveragePlan('海上生明月，天涯共此时。',{book:'chibi',useStyles:true});
  assert.equal(chibi.main.script,'行楷');
  assert.ok(!chibi.offer&&!chibi.supplement);
  assert.equal(chibi.stats.missing,1);
  const sentence='海上生明月，天涯共此时。';
  const suggestion=coveragePlan(sentence);
  assert.equal(suggestion.main.script,'行楷');
  assert.ok(suggestion.swap&&suggestion.swap.total===10);
  assert.ok(!chibi.swap&&!coveragePlan(sentence,{script:'行楷'}).swap);
  const swapped=coveragePlan(sentence,{script:suggestion.swap.script,useStyles:true});
  assert.equal(swapped.stats.missing,0);assert.equal(swapped.stats.style,suggestion.swap.count);
  assert.ok(swapped.tokens.every(t=>t.g.book.script===suggestion.swap.script));
  assert.equal(coveragePlan('你好',{mode:'works'}).swap,null);
  const peer=coveragePlan('床',{book:'luoshen'}).tokens[0].g;
  assert.ok(peer.real&&peer.book.artist!=='赵孟頫');
  assert.equal(coveragePlan('床',{book:'luoshen',mode:'works'},{0:{id:peer.id}}).tokens[0].g,null);
  const query='山重水复疑无路柳暗花明又一村',idx=J.catalog(lib);
  const hits=mode=>idx.results(query,normal.plans,b=>b.real,mode);
  assert.ok(hits('script').some(p=>p.cross&&p.book.script==='行书'));
  assert.equal(hits('works').length,0);
  assert.equal(hits('strict').length,0);
});
test('所有书体的手选、异体及字库填补均受当前范围约束',()=>{
  const line='书山有路勤为径，床前明月光。头发出发，天地玄黄。柳村空明𪚥';
  for(const b of lib.books){
    const full=plan(line,{book:b.key,useStyles:true});
    const plain=plan(line,{book:b.key});
    const narrow=plan(line,{book:b.key,mode:'works'});
    assert.ok(full.stats.missing<=plain.stats.missing&&plain.stats.missing<=narrow.stats.missing);
    for(const [i,t] of full.tokens.entries()){
      if(!b.real)assert.ok(!t.g||t.g.book===b);
      assert.ok([...t.allowed,...t.alternatives].every(g=>g.book.script===b.script));
      if(t.g&&!t.g.real&&b.real)assert.equal(t.g.book,full.supplement);
      if(plain.tokens[i].g)assert.equal(t.g?.id,plain.tokens[i].g.id,b.key+' · '+t.ch);
      if(narrow.tokens[i].g)assert.ok(J.compatible(b,t.g.book));
      if(t.allowed.some(g=>g.book===b))assert.equal(t.g.book,b);
    }
    assert.ok(new Set(full.tokens.filter(t=>t.kind==='style').map(t=>t.g.book)).size<=1);
  }
});

test('同书家模式先用本帖，再只查同一书家同一书体的其他帖',()=>{
  const text='江茶暢你𪚥';
  const p=plan(text,{book:'chibi',family:false,supplement:'wang',mode:'fill'});
  assert.deepEqual(p.tokens.map(t=>t.kind),['primary','missing','missing','missing','missing']);
  assert.equal(p.main.script,'行楷');
  assert.ok(lib.lookup.get('茶').some(g=>g.real&&g.book.artist===p.main.artist));
  const q=plan(text,{book:'letter',mode:'works'});
  assert.deepEqual(q.tokens.map(t=>t.kind),['other','primary','missing','missing','missing']);
  assert.ok(['letter8','letter10'].includes(q.tokens[0].g.book.key));
  assert.equal(q.tokens[1].g.book.key,'letter');
  assert.equal(q.tokens[2].allowed.length,0);
  assert.ok(lib.lookup.get('畅').some(g=>g.book.key==='lanting'));
  assert.equal(plan(text,{book:'letter',mode:'strict'}).stats.missing,4);
  const couplet=plan('清风著书',{book:'xi'});
  assert.equal(couplet.stats.missing,0);
  assert.ok(couplet.tokens.every(t=>t.g.book.artist==='何绍基'&&t.g.book.script==='隶书'));
  assert.deepEqual(couplet.tokens.map(t=>t.g.book.key),['xi','xi','lian','lian']);
  const c=plan('龘𪚥');assert.equal(c.stats.missing,2);
  assert.equal(J.evidence(c,J.layout(c)).main,null);
});
test('书家、书体均可限定，楷、行楷、行、行草、草、隶分开检索',()=>{
  for(const [script,author,text] of [
    ['楷书','赵孟頫','上有黄庭下有关元'],['行楷','赵孟頫','江上清风'],
    ['行书','王羲之','惠风和畅'],['行书','米芾','山清气爽'],['行书','赵孟頫','山茶花'],
    ['草书','赵孟頫','春深犹寒'],['行草','赵孟頫','天地玄黄'],['章草','赵雍','天地玄黄'],['篆书','杨沂孙','文章無用等畫虎'],['隶书','何绍基','清风著书']
  ]){
    const p=plan(text,{script,artist:author});
    assert.equal(p.stats.missing,0,text);
    assert.ok(p.tokens.every(t=>t.g.real&&t.g.book.artist===author&&t.g.book.script===script));
  }
  const poem='床前明月光，疑是地上霜。举头望明月，低头思故乡。';
  const fixed=plan(poem,{book:'qian'});
  assert.equal(fixed.stats.primary,14);
  assert.equal(fixed.stats.missing,6);
  for(const opt of [{artist:'赵孟頫',script:'隶书'},{artist:'王羲之',book:'chibi'},
    {script:'隶书',book:'qian'},{script:'未收录'},{book:'unknown'}]){
    const none=plan('天地',opt);
    assert.equal(none.main,null);
    assert.ok(none.tokens.every(t=>!t.g&&!t.allowed.length&&!t.alternatives.length));
    assert.equal(J.layout(none).items.length,2);
  }
  const grass=lib.works.find(b=>b.key==='yong');
  assert.ok(!grass.lines.some(line=>line[0]===7&&line[1]===6));
  assert.equal(plan('駭躍超驤誅斬盜賊捕獲叛亡',{script:'章草',artist:'赵雍'}).stats.missing,12);
});
test('所有主帖和整篇字库的自动及手选候选均限在同一体系',()=>{
  const text='江上清风，山茶花。天地玄黄，松髮發云里。人月水光，惠风和畅。清风著书。你𪚥';
  for(const b of lib.books)for(const mode of ['works','strict','fill','script']){
    const opt={mode,book:b.key,family:false,supplement:b.key==='wang'?'mi':'wang'};
    const ok=g=>g.book===b||mode!=='strict'&&b.real&&g.real&&(mode==='script'||g.book.artist===b.artist)&&g.book.script===b.script;
    const p=plan(text,opt),locks={};
    for(const t of p.tokens){
      assert.ok(!t.g||ok(t.g));
      assert.ok([...t.pool,...t.allowed,...t.alternatives].every(ok));
      if(t.allowed.some(g=>g.book===b))assert.equal(t.g.book,b);
      const foreign=lib.lookup.get(t.key)?.find(g=>!ok(g));
      if(foreign)locks[t.index]={id:foreign.id};
    }
    const edited=plan(text,opt,locks);
    assert.deepEqual(edited.tokens.map(t=>t.g?.id),p.tokens.map(t=>t.g?.id));
    const used=J.evidence(edited,J.layout(edited)).characters.filter(c=>c.reference);
    assert.ok(used.every(c=>(mode==='script'||c.artist===b.artist)&&c.script===b.script));
    if(!b.real)assert.ok(used.every(c=>c.collection===b.label&&c.notice));
  }
});
test('同简字根据语境区别，改列宽不改变读法，仍可手选',()=>{
  const text='松风轻松，头发出发，皇后以后，白云子云。';
  for(const limit of [0,1,4,7]){
    const p=plan(text,{limit,book:'zhao'});
    assert.equal(p.tokens.map(t=>t.g?.form||'？').join(''),'松风轻鬆头髮出發皇后以後白雲子云');
  }
  const hair=plan('髮發',{book:'zhao'});
  assert.deepEqual(hair.tokens.map(t=>t.g?.form),['髮','發']);
  const auto=plan('松风',{book:'zhao'});
  const alt=auto.tokens[0].alternatives.find(g=>g.form==='鬆');
  assert.ok(alt);
  const lock={0:{id:alt.id}};
  assert.equal(plan('松风',{book:'zhao'},lock).tokens[0].g,alt);
  assert.notEqual(plan('松风',{mode:'works'},lock).tokens[0].g,alt);
  const s=plan('风風',{book:'chibi'});
  assert.equal(s.tokens[0].key,s.tokens[1].key);
});
test('全索引逐字可查，整篇字库须主动选择，原帖缺字不取字库',()=>{
  const missing=[];
  for(const [ch,all] of lib.lookup){
    const hit=plan(ch).tokens[0]?.g;
    if(hit){assert.ok(hit.real);continue}
    const found=lib.styles.some(b=>all.some(g=>g.book===b)&&plan(ch,{book:b.key}).tokens[0]?.g);
    if(!found)missing.push(ch);
  }
  assert.deepEqual(missing,[]);
});
test('书架按作者、别称、繁简、拼音、书体、原句和组词检索，区分字库与原帖',()=>{
  const idx=J.catalog(lib),p=plan('山茶花');
  const search=(q,accept,strict)=>idx.results(q,p.plans,accept,strict);
  const keys=q=>search(q).map(r=>r.book.key);
  assert.ok(idx.scripts.length>=11&&idx.scripts.includes('章草')&&idx.scripts.includes('篆书'));
  assert.ok(new Set(lib.books.map(b=>b.artist)).size>=22);
  assert.deepEqual(keys('  '),p.plans.map(p=>p.book.key));
  assert.deepEqual(keys('Zhao Mengfu'),keys('趙孟頫'));
  assert.deepEqual(keys('赵孟俯'),keys('赵孟頫'));
  assert.ok(keys('鄭板橋').includes('banqiao'));
  assert.ok(keys('王右軍').includes('lanting'));
  assert.ok(keys('蘭亭集序').includes('lanting'));
  assert.ok(keys('第十一札').includes('letter'));
  assert.ok(keys('赤壁赋').includes('chibi'));
  assert.ok(keys('柳公權').includes('liu'));
  assert.ok(keys('顏真卿').includes('yan'));
  assert.ok(search('颜真卿').every(r=>r.book.artist==='颜真卿'));
  assert.ok(search('篆書').length>=4&&search('篆書').every(r=>r.book.script.includes('篆')));
  assert.ok(search('楊沂孫 篆書').every(r=>r.book.artist==='杨沂孙'&&r.book.script==='篆书'));
  assert.ok(keys('山清氣爽').includes('shusu'));
  assert.ok(keys('王右軍蘭亭').includes('lanting'));
  assert.ok(keys('管道升行書').includes('guan'));
  assert.deepEqual(keys('蘇東坡 寒食帖'),['hanshi']);
  assert.deepEqual(keys('蘇軾渡海'),['duhai']);
  assert.deepEqual(keys('黄山谷 松风阁'),['songFeng']);
  assert.deepEqual(keys('欧体'),['huangfu']);
  assert.deepEqual(keys('劉墉 小楷'),['liuSmall']);
  assert.deepEqual(keys('王澍大篆'),['shiGu']);
  assert.deepEqual(keys('顏真卿 行書'),['jiZhi']);
  for(const script of idx.scripts){
    const results=search(script);
    assert.ok(results.length&&results.every(r=>r.book.script===script),script);
  }
  assert.deepEqual(keys('文征明草書'),['wenCao']);
  assert.deepEqual(keys('文徵明 行书'),['wenRun']);
  assert.deepEqual(keys('鄭板橋 六分半書'),['liuFen']);
  assert.equal(plan('照人秋月',{book:'hongXiang'}).stats.primary,4);
  assert.equal(plan('暖蒸花气日溶溶',{book:'wenCao'}).stats.primary,7);
  assert.equal(plan('口訣手授',{book:'liuFen'}).stats.primary,4);
  assert.equal(plan('满袖天香',{book:'wenCao',mode:'works'}).stats.missing,3);
  assert.equal(plan('满袖天香',{book:'wenRun'}).stats.primary,4);
  assert.ok(keys('趙孟頫赤壁賦').includes('chibi'));
  for(const script of idx.scripts){
    const found=search(script);
    assert.equal(found.length,lib.books.filter(b=>b.script===script).length,script);
    assert.ok(found.every(r=>r.book.script===script),script);
  }
  assert.equal(keys('惠茶領次')[0],'letter');
  assert.equal(keys('山茶花')[0],'letter');
  assert.equal(keys('清風著書')[0],'suYang');
  assert.ok(keys('清風著書').includes('xi'));
  assert.equal(search('清風著書',b=>b.script==='隶书')[0].book.key,'xi');
  assert.ok(!search('清風著書',b=>b.real&&b.script==='隶书',true).length);
  assert.ok(keys('祝枝山 千字文').includes('zhuKai'));
  assert.equal(keys('宋四家').length,7);
  for(let n=1;n<=11;n++)assert.ok(keys('第'+n+'札').includes(n===11?'letter':'letter'+n));
  assert.equal(keys('王澍 草书')[0],'wangShuCao');
  assert.equal(search('山茶花',b=>b.real,true).length,0);
  assert.deepEqual(search('王羲之',b=>b.artist==='米芾'),[]);
  assert.deepEqual(keys('𪚥𪚥'),[]);
  for(const b of lib.books){
    assert.ok(keys(b.artist+' '+b.script).includes(b.key),b.key);
    assert.ok(keys(b.name).includes(b.key),b.key);
    const glyphs=idx.specimen(b,'山水',2);
    assert.equal(glyphs.length,2,b.name);assert.ok(glyphs.every(g=>g.book===b));
  }
});
test('例句各有完整出处，标明跨书家取字，所有例句全文同体',()=>{
  const idx=J.catalog(lib),seen=new Set(),represented=new Set();
  let direct=0,cross=0;
  for(const [s,k,,scope] of J.examples){
    const phrase=idx.plain(s);
    assert.ok(phrase&&!seen.has(phrase),s);seen.add(phrase);
    const p=coveragePlan(s,{book:k});
    assert.ok(p.main,s);
    const preview=J.examplePlan(lib,s,{book:k,preferMi:false});
    assert.equal(preview.main?.key,p.main.key,s);
    assert.deepEqual(preview.tokens.map(t=>t.g?.id),p.tokens.map(t=>t.g?.id),s);
    assert.deepEqual(preview.stats,p.stats,s);
    assert.equal(p.stats.missing,0,s);
    if(p.main.real)direct++;
    else assert.equal(k,p.main.key);
    represented.add(p.main.key);
    if(scope==='script'){
      assert.ok(p.main.real&&p.stats.peer,s);cross++;
      assert.ok(coveragePlan(s,{mode:'works'}).stats.missing,s);
    }
    for(const t of p.tokens){
      assert.equal(t.g.book.script,p.main.script);
      if(scope!=='script')assert.equal(t.g.book.artist,p.main.artist);
      assert.equal(t.g.real,p.main.real);
    }
    checkPlacement(J.layout(p));
    const settings={limit:5,breaks:'pause',alignment:'center',tracking:-12};
    const narrow=coveragePlan(s,{...settings,book:k});
    assert.equal(narrow.stats.missing,0,s);
    checkPlacement(J.layout(narrow,settings));
  }
  for(const scope of [{artist:'苏轼'},{script:'行书'},{book:'hanshi',mode:'strict'},{artist:'蔡襄',script:'大篆'}]){
    const preview=J.examplePlan(lib,'春江晚景',scope),p=plan('春江晚景',scope);
    assert.equal(preview.main?.key,p.main?.key);
    assert.deepEqual(preview.tokens.map(t=>t.g?.id),p.tokens.map(t=>t.g?.id));
  }
  assert.ok(J.examples.length>=1281&&direct>=1057&&cross>=14);
  assert.deepEqual(lib.books.filter(b=>!represented.has(b.key)).map(b=>b.key),[]);
});
test('新图版每一列的字序、图版号和采录边界与登记表一致',()=>{
  for(const work of additions){
    const b=lib.works.find(b=>b.key===work.key);
    assert.equal(b.artist,work.artist);assert.equal(b.script,work.script);
    let i=0;
    for(const page of work.pages)for(const [j,c] of page.columns.entries()){
      const row=b.lines[i++],box=c.box;
      assert.equal(row[0],page.page);assert.equal(row[1],c.line??j+1);
      assert.equal(row[5],c.text);assert.equal(row[3],box[2]);assert.equal(row[4],box[3]);
      assert.ok(box[0]>=0&&box[1]<=page.size[0]&&box[2]>=0&&box[3]<=page.size[1]);
    }
    assert.equal(i,b.lines.length);assert.equal(b.licence,'https://creativecommons.org/licenses/by/4.0/');
    assert.ok(b.scan.endsWith(work.filename));
  }
});
test('中西标点、空格、手动换行、无标点绝句与自定列宽',()=>{
  const parts=(s,opt)=>J.parse(s,opt).map(col=>col.map(t=>t.ch).join(''));
  assert.deepEqual(parts('，！\r\n ……'),[]);
  assert.deepEqual(parts('甲，乙。丙,丁!\n戊'),['甲','乙','丙','丁','戊']);
  assert.deepEqual(parts('水光，接天\n白露横江',{breaks:'flow'}),['水光接天','白露横江']);
  assert.ok(J.parse('水光，接天',{breaks:'pause'})[0][2].gap>0);
  assert.ok(!plan('水 光').tokens[1].linked);
  const poem='春眠不觉晓处处闻啼鸟夜来风雨声花落知多少';
  assert.deepEqual(parts(poem),['春眠不觉晓','处处闻啼鸟','夜来风雨声','花落知多少']);
  assert.deepEqual(parts('人间四月芳菲尽山寺桃花始盛开长恨春归无觅处不知转入此中来').map(c=>c.length),[7,7,7,7]);
  assert.deepEqual(parts(poem,{limit:7}).map(c=>c.length),[7,7,6]);
  assert.equal(plan('甲𪚥乙').tokens.length,3);
});
test('同一原行连续字保留二维位移和长宽比，逐行校验',()=>{
  let pairs=0;
  for(const main of lib.works){
    const columns=main.lines.map(()=>[]);
    for(const g of lib.byId.values())if(g.book===main){
      const c=columns[g.line];
      c.push({index:g.order,g,gap:0,linked:J.follows(c.at(-1)?.g,g)});
    }
    for(const col of columns.filter(c=>c.length)){
      const geom=J.layout({columns:[col],main});
      for(const [i,p] of geom.items.entries()){
        tiny(p.w/p.h,p.g.w/p.g.h);
        if(!p.t.linked)continue;
        const prev=geom.items[i-1];
        tiny(p.x-prev.x,(p.g.x-prev.g.x)*J.scale(p.g));
        tiny(p.y-prev.y,(p.g.y-prev.g.y)*J.scale(p.g));
        pairs++;
      }
    }
  }
  assert.ok(pairs>3750);
  assert.equal(coveragePlan('水光接天').stats.links,3);
  assert.equal(coveragePlan('天朗气清惠风和畅').stats.links,7);
});
test('锁定重字、重排、限幅与命中测试',()=>{
  const p=plan('江上，横江',{book:'chibi'});
  assert.notEqual(p.tokens[0].g.id,p.tokens[3].g.id);
  const swap=p.tokens[0].allowed.find(g=>g.book===p.main&&g!==p.tokens[0].g);
  const locks={0:{id:swap.id,size:1.27,y:13}};
  const q=plan('江上，横江',{book:'chibi'},locks);
  assert.equal(q.tokens[0].g,swap);
  const g=J.layout(q,{},locks);
  assert.ok(g.axes[0]>g.axes[1]);
  assert.equal(J.hit(g,-700,-10),-1);
  for(const p of g.items)assert.equal(J.hit(g,p.x+p.w/2,p.y+p.h/2),p.t.index);
  assert.equal(J.layout(plan('')).items.length,0);
});
function checkPlacement(l){
  let prev;
  for(const o of l.items){
    assert.ok(o.x>=0&&o.y>=0&&o.x+o.w<=l.w&&o.y+o.h<=l.h);
    if(o.g)tiny(o.w/o.h,o.g.w/o.g.h);
    if(prev&&prev.column===o.column&&prev.y+prev.h>o.y+1e-6){
      assert.ok(o.g?.edge&&J.follows(prev.g,o.g));
      assert.ok(o.y-prev.y>=(o.g.y-prev.g.y)*o.k-1e-6);
      tiny(o.x-prev.x,(o.g.x-prev.g.x)*o.k);
    }
    prev=o;
  }
  for(let j=1;j<l.axes.length;j++){
    assert.ok(l.axes[j]+l.columns[j].maxX<l.axes[j-1]+l.columns[j-1].minX);
  }
}
test('交错笔画在原坐标中不重复，点击交叠区命中所属的字，手调后不再沿用原界',()=>{
  function alpha(g){
    const png=Buffer.from(g.png,'base64'),pos=png.indexOf('IDAT');
    assert.equal(png[24],4);
    const data=inflateSync(png.subarray(pos+4,pos+4+png.readUInt32BE(pos-4)));
    return (x,y)=>{
      const col=x-g.x,row=y-g.y;
      const value=data[row*(1+Math.ceil(g.w/2))+1+(col>>1)];
      return col%2?value&15:value>>4;
    };
  }
  const edges=Array.from(lib.byId.values()).filter(g=>g.edge);
  assert.equal(edges.length,newCols.reduce((n,c)=>n+Object.keys(c.curves||{}).length,0));
  assert.ok(edges.length>=3);
  for(const b of edges){
    const a=lib.byId.get(b.book.key+'/'+b.line+'/'+(b.order-1));
    const p={columns:[[{index:0,g:a,gap:0},{index:1,g:b,linked:true,gap:0}]],main:b.book};
    const geom=J.layout(p),[top,lower]=geom.items;
    const first=alpha(a),second=alpha(b);
    const overlap=a.y+a.h-b.y;
    assert.ok(overlap>=0,b.id);
    tiny(top.y+top.h-lower.y,overlap*top.k);
    tiny(lower.y-top.y,(b.y-a.y)*top.k);
    let checked=0;
    for(let y=b.y;y<a.y+a.h;y++)for(let x=Math.max(a.x,b.x);x<Math.min(a.x+a.w,b.x+b.w);x++){
      const v=first(x,y),w=second(x,y);
      assert.ok(!v||!w,a.id+' & '+b.id);
      if(!(v||w))continue;
      assert.equal(J.hit(geom,top.x+(x-a.x+.5)*top.k,top.y+(y-a.y+.5)*top.k),v?0:1);
      checked++;
    }
    if(overlap>0)assert.ok(checked>0,b.id);
    else{
      assert.equal(checked,0);
      assert.equal(J.hit(geom,top.x+top.w/2,top.y+top.h-.1),0);
      assert.equal(J.hit(geom,lower.x+lower.w/2,lower.y+.1),1);
    }
    for(const edits of [{0:{x:2}},{1:{size:1.2}},{1:{y:-10}}]){
      const [i,j]=J.layout(p,{},edits).items;
      assert.ok(i.y+i.h<=j.y+1e-6);
    }
  }
});
// Preserve the historical narrow dictionary glyph as a regression case.
function beforeAlbum(text,options,edits){
  const prior=b=>b.key!=='zhaoBi';
  const shelf={...lib,books:lib.books.filter(prior),works:lib.works.filter(prior),
    lookup:{get:key=>lib.lookup.get(key)?.filter(g=>prior(g.book))}};
  return J.compose(shelf,text,options,edits);
}
test('窄而轻的字按同列墨迹等比放大，长竖不影响字身判断，保留原字和字距',()=>{
  const plan=beforeAlbum;
  const settings={book:'luoshen',useStyles:true};
  const q=plan('一鹤凌云舞',settings),sparse=plan('一鹤凌云舞',{book:'luoshen'});
  assert.equal(q.stats.style,1);
  const l=J.layout(q),[one,crane,rise,cloud,dance]=l.items;
  assert.equal(dance.t.kind,'style');
  assert.equal(dance.g.book.script,'行书');
  const ink=p=>p.w*p.h*p.g.m[4]*p.opacity/100;
  assert.ok(dance.w>=crane.w*.84,'长竖下的舞字主体过窄 '+dance.w);
  assert.ok(dance.w<cloud.w&&dance.h<rise.h*1.45);
  assert.ok(ink(dance)>=ink(cloud)&&ink(dance)<ink(crane));
  assert.ok(one.h<crane.h*.2&&one.w<crane.w);
  checkPlacement(l);
  const before=J.layout(sparse);
  for(const p of [one,crane,rise,cloud]){
    const r=before.items[p.t.index];
    assert.equal(p.g,r.g);tiny(p.w,r.w);tiny(p.h,r.h);tiny(p.y,r.y);
    tiny(p.x-l.axes[0],r.x-before.axes[0]);
  }
  const pair=J.layout(plan('一鶴凌雲舞',settings));
  tiny(pair.items[4].w,dance.w);
  const follow=J.layout(plan('一鹤凌云舞，舞龙。',settings),{tracking:-17,gutter:100});
  checkPlacement(follow);
  const edits={4:{id:dance.g.id,size:.8,x:9,y:4}};
  const manual=J.layout(plan('一鹤凌云舞',settings,edits),{},edits);
  tiny(manual.items[4].w,dance.w*.8);
  tiny(manual.items[4].h,dance.h*.8);
  for(const [i,p] of manual.items.slice(0,4).entries())tiny(p.w,l.items[i].w);
  checkPlacement(manual);
  const actual=J.evidence(q,l).characters[4];
  assert.equal(actual.reference,dance.g.id);
  assert.ok(Math.abs(actual.placed[2]-dance.w)<.001);
});

test('自动适配区分细长收笔与完整字身，窄列可参考全篇，手调不会带动其他字',()=>{
  // Reuse the original neighbours to isolate optical sizing from changes in ranking.
  const anchors={0:{id:'shusu/63/4'},1:{id:'shusu/62/6'}};
  const p=beforeAlbum('一鹤凌云舞',{script:'行书',useStyles:true},anchors);
  assert.deepEqual(p.tokens.slice(0,2).map(t=>t.g.id),[anchors[0].id,anchors[1].id]);
  const {main,tokens}=p,last=tokens[4];
  assert.equal(last.kind,'style');
  const size=(columns,edits)=>J.layout({columns,main},{},edits).items.at(-1).w;
  const control=m=>({...last,g:{...last.g,m}});
  const whole=size([tokens]),solo=size([[last]]);
  assert.ok(whole>solo*1.24&&whole<=solo*1.35);
  tiny(size([tokens.slice(0,4),[last]]),whole);
  tiny(size([tokens],{1:{size:1.6},2:{size:.6}}),whole);
  const dense=last.g.m.slice(),upright=last.g.m.slice();
  dense[4]*=2;
  for(let i=5;i<upright.length;i+=2){upright[i]=0;upright[i+1]=100}
  for(const m of [dense,upright]){
    const glyph=control(m);
    tiny(size([[...tokens.slice(0,4),glyph]]),size([[glyph]]));
  }
  const all=plan('舞龙舞凤',{book:'wang'});
  const dict=J.layout(all).items[0];
  assert.ok(dict.w>J.layout({main:all.main,columns:[[all.tokens[0]]]}).items[0].w*1.2);
  const regular=plan('一鹤舞',{book:'chibi'});
  const real=J.layout(regular).items.at(-1);
  tiny(real.w,J.layout({main:regular.main,columns:[[regular.tokens.at(-1)]]}).items[0].w);
});

test('随机字句与极限滑杆，检查字形不拉伸、不叠压、不出纸',()=>{
  let seed=53;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const alphabet=Array.from('之風月山水江花灯茶高清天一心永古詩明你发光承我𪚥日安已三千金龙风，。');
  for(let i=0;i<80;i++){
    const s=Array.from({length:42},()=>alphabet[Math.floor(rand()*alphabet.length)]).join('');
    const edits={};for(let j=0;j<42;j++)if(rand()<.35)edits[j]={size:.58+rand()*1.07,x:rand()*72-36,y:rand()*72-36};
    const p=plan(s,{limit:i%13},edits);
    const l=J.layout(p,{margin:35,gutter:100,tracking:i%2?-17:40,alignment:i%3?'top':'center'},edits);
    checkPlacement(l);
  }
});
test('逐字出处清单和 PNG 署名可回读，新增块的 CRC 正确',()=>{
  const p=plan('山茶花，江月你𪚥',{book:'letter'}),l=J.layout(p);
  const report=J.evidence(p,l);
  assert.equal(report.characters.length,7);
  assert.equal(report.characters.at(-1).source,'缺字');
  assert.equal(report.script,'行书');assert.equal(report.artist,'赵孟頫');
  assert.equal(report.characters[4].reference,p.tokens[4].g.id);
  assert.match(report.credit,/CC BY 4\.0/);
  assert.doesNotMatch(report.credit,/Apache-2\.0/);
  const dict=plan('你',{book:'wang'}),collection=J.evidence(dict,J.layout(dict));
  assert.match(collection.credit,/Apache-2\.0/);
  assert.match(collection.characters[0].notice,/未核定/);
  assert.equal(collection.scope,'collection');
  assert.equal(collection.main,null);
  const sample=Buffer.from(p.tokens[0].g.png,'base64');
  const bytes=Buffer.from(J.creditPNG(sample,report.credit)),idx=sample.length-12;
  const size=bytes.readUInt32BE(idx),chunk=bytes.subarray(idx+4,idx+8+size);
  assert.equal(chunk.toString('ascii',0,4),'iTXt');
  assert.equal(chunk.toString('utf8',15),report.credit);
  assert.equal(crc32(chunk),bytes.readUInt32BE(idx+8+size));
  assert.deepEqual(bytes.subarray(-12),sample.subarray(-12));
  assert.throws(()=>J.creditPNG(new Uint8Array(3),''));
});
test('矢量描摹保留内孔、离点与淡墨，用曲线闭合，坐标回到原图范围',()=>{
  const w=21,h=23,mask=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const hole=x>3&&x<11&&y>3&&y<19;
    if(x<15&&!hole||x===20&&y===22)mask[x+w*y]=255;
  }
  const ink=J.traceInk(mask,w,h);
  assert.deepEqual(J.traceInk(mask,w,h),ink);
  assert.equal((ink.d.match(/M/g)||[]).length,3);
  assert.equal((ink.d.match(/Z/g)||[]).length,3);
  assert.match(ink.d,/^M[0-9 .MLQZ]+Z$/);
  assert.ok(ink.d.includes('Q'));
  const dim=J.traceInk(mask.map(x=>x?102:0),w,h,84,46);
  assert.ok(dim.opacity>.35&&dim.opacity<.5);
  const xy=dim.d.match(/[\d.]+/g).map(Number);
  assert.ok(xy.every((v,i)=>v>=0&&v<=(i%2?46:84)));
  assert.ok(xy.some(x=>x>80));
  assert.throws(()=>J.traceInk(mask,21,22),/尺寸/);
  assert.throws(()=>J.traceInk(new Uint8Array(6),2,3),/墨迹/);
  for(const sample of [[255],[255,0,0,255],[0,255,255,0]]){
    const n=Math.sqrt(sample.length);
    assert.match(J.traceInk(sample,n,n).d,/^M.*Q.*Z$/);
  }
});

test('单字 SVG 转义来源信息，整幅重复字可分别编辑，保留空位与出处',()=>{
  const p=plan('江江，茶。',{book:'chibi',mode:'strict'}),geo=J.layout(p);
  const g=p.tokens[0].g,ink=J.traceInk([255],1,1);
  const one=J.glyphSVG({...g,book:{...g.book,name:'山<&>𠮷',credit:'</metadata><script>1</script>\x01'}},ink);
  assert.match(one,/山&lt;&amp;&gt;𠮷/);
  assert.doesNotMatch(one,/<script|\x01|<image|data:image/);
  const paths=new Map(p.tokens.filter(t=>t.g).map(t=>[t.g.id,ink]));
  const xml=J.sheetSVG(p,geo,paths);
  assert.equal((xml.match(/<path /g)||[]).length,2);
  assert.ok(xml.includes('id="char-1"')&&xml.includes('id="char-2"'));
  assert.doesNotMatch(xml,/id="char-3"|<image|<text|<use|data:image/);
  assert.match(xml,/fill-rule="evenodd"/);
  assert.match(xml,/缺字/);
  assert.throws(()=>J.sheetSVG(p,geo,new Map()),/矢量字形/);
});

test('单文件含数据、样式与脚本，无运行时联网请求',()=>{
  const html=bundle();
  assert.ok(html.startsWith('<!doctype html>'));
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<script[^>]* src=|<link[^>]* href=|\bfetch\(|\bXMLHttpRequest/);
  assert.doesNotMatch(html,/<!--data-->|\/\*scripts\*\/|\/\*styles\*\//);
  assert.match(html,/id="catalog">{"books":\[/);
  assert.doesNotMatch(html,/临池\.html|灵池\.html/);
  assert.equal(library(false).books.length,lib.works.length);
});

require('./src/ink.js');require('./src/book-files.js');require('./src/personal.js');

test('导入释文按原行或正文字数分列，跳位不吞字，PDF 页码可分段选择',()=>{
  const {lines}=J.scan;
  assert.deepEqual(lines('天、地，玄黄。\r\n 𠮷□〇？',2),[['天','地'],['玄','黄'],['𠮷','·'],['〇','·']]);
  assert.deepEqual(lines('A 和，·。暢!'),[['和','·','暢']]);
  const p=J.files.parsePageList;
  assert.deepEqual(p('1， 3至6, 4,8-9',9),[1,3,4,5,6,8,9]);
  for(const v of ['','9-5','3,','1.5','1-12','0','8、9'])assert.throws(()=>p(v,10));
  assert.throws(()=>p('1-65',80));
});

function trialBoard(reverse=false){
  const w=260,h=360,rgb=new Uint8ClampedArray(w*h*4);
  const paper=reverse?20:232,ink=reverse?225:26;
  function fill(x,y,width,height,v){
    for(let i=y;i<y+height;i++)for(let j=x;j<x+width;j++)rgb.set([v,v,v,255],4*(i*w+j));
  }
  fill(0,0,w,h,paper);
  for(const x of [36,173])for(const y of [27,145,264])fill(x,y,54,70,ink);
  for(let y=0;y<h;y++)fill(118+Math.floor(y/141),y,24,1,ink);
  for(let u=3;u<18;u++)for(let v=4;v<16;v++)rgb.set([191,22,18,255],4*(u*w+v));
  return {w,h,rgb};
}
test('真墨与拓片分别去底，过滤朱印和偏斜装裱缝，竖排左右起、横排、手框各自独立',()=>{
  const S=J.scan;
  for(const reverse of [false,true]){
    const {rgb,w,h}=trialBoard(reverse);
    const page={crop:[0,0,w,h],direction:'rtl',text:'天朗清\n惠和暢',count:0,even:false};
    const im=S.inkMap(rgb,w,h,page),rows=S.lines(page.text);
    assert.equal(im.reverse,reverse);assert.equal(im.pixels[10*w+10],0);
    const disabled=S.inkMap(rgb,w,h,{...page,mount:false});
    assert.ok(disabled.pixels[50*w+128]>120);assert.equal(im.pixels[50*w+128],0);
    for(const direction of ['rtl','ltr','rows']){
      const opts={...page,direction},lines=direction==='rows'?S.lines('天惠\n朗和\n清暢'):rows;
      const boxes=S.segment(im,opts,lines);
      assert.equal(boxes.length,lines.length);
      const start=S.glyph(im,boxes[0][0]);
      assert.equal(start.x,direction==='rtl'?173:36);
      assert.equal(start.y,27);
      for(const b of boxes.flat()){
        const g=S.glyph(im,b);
        assert.deepEqual([g.w,g.h],[54,70]);
        assert.deepEqual(S.metrics({...g,buf:g.alpha}).slice(0,2),[50,50]);
      }
      assert.equal(S.regions(im,{...opts,boxes},lines),boxes);
    }
    assert.throws(()=>S.segment(im,{...page,crop:[2,1,4,2]},rows));
    const raw=S.inkMap(rgb,w,h,{...page,seals:false,tone:reverse?'white':'black',level:50});
    assert.ok(raw.pixels[10*w+10]>80);
  }
});

test('字帖备份仅接收带图版和释文的记录，拒绝损坏的字框与外部图片',async()=>{
  const F=J.files,b=lib.works[0],gif=b.rows[0],w=gif[5],h=gif[6];
  const page={image:'data:image/png;base64,'+gif[8],w,h,number:1,source:'天.png',text:'天',count:0,
    crop:[0,0,w,h],direction:'rtl',tone:'auto',level:0,seals:true,mount:false,even:false,boxes:[[[0,0,w,h]]]};
  const raw={name:'练习',artist:'',script:'行书',note:'原稿',pages:[page]};
  const restored=F.loadBackup(await F.backup(raw).text());
  assert.deepEqual(restored,{...raw,artist:'佚名'});
  assert.ok(F.bookFrom(raw,'local-1').isolated);
  for(const patch of [{image:'https://example.invalid/data.png'},{image:'data:text/html;base64,QQ=='},
      {boxes:[[[0,0,w+1,h]]]},{text:'·'},{text:'书法'},{w:9999999},{number:0},{level:111}]){
    assert.throws(()=>F.validate({...raw,pages:[{...page,...patch}]}));
  }
  assert.throws(()=>F.loadBackup('{"characters":[]}'));
  assert.throws(()=>F.loadBackup('{"format":"jizi-book","version":9}'));
  assert.throws(()=>F.validate({...raw,pages:Array(65).fill(page)}));
});

test('自录帖可跨书家同体互补，未署名的字帖彼此隔离',()=>{
  const source=lib.works.find(b=>b.key==='lanting'),mine=J.library({books:[],variants:{}});
  function single(key,ch,artist='临摹者',script='行书'){
    const b=J.files.bookFrom({artist,name:'手录'+ch,script},'local-'+key);
    b.unit=source.unit;
    const g=lib.lookup.get(ch).find(v=>v.book===source);
    b.rows=[[ch,0,1,g.x,g.y,g.w,g.h,g.m,g.png]];
    b.lines=[[1,1,g.src[2],0,g.y+g.h,ch,g.src[6],{unit:source.unit,leaf:1}]];
    return b;
  }
  for(const b of [single('a','天'),single('b','清'),single('c','山','临摹者','草书'),
      single('d','和','乙'),single('e','有',''),single('f','之','')])mine.put(b);
  const compose=(s,key,extra={})=>J.compose(mine,s,{book:'local-'+key,...extra});
  assert.deepEqual(compose('天清山和','a').tokens.map(t=>t.kind),['primary','other','missing','peer']);
  assert.deepEqual(compose('天清山和','a',{mode:'works'}).tokens.map(t=>t.kind),['primary','other','missing','missing']);
  assert.equal(compose('有之','a',{useStyles:true}).stats.missing,2);
  assert.equal(compose('有之','e').stats.missing,1);
  assert.equal(compose('天清','a',{mode:'strict'}).stats.missing,1);
  const search=J.catalog(mine);
  assert.equal(search.results('自录 乙 行书',mine.books.map(book=>({book}))).length,1);
  assert.equal(mine.byId.size,6);
  mine.put(single('a','之'));assert.equal(mine.byId.size,6);assert.ok(!mine.lookup.has('天'));
  mine.remove('local-b');assert.equal(mine.works.length,5);assert.ok(!mine.lookup.has('清'));
  assert.throws(()=>mine.put({...source}));
});

test('本机存储受限时可临时导入，取消校订保留旧释文，移除后清空',async()=>{
  const db=J.personalStore(()=>{throw Error('disabled')});
  assert.deepEqual(await db.open(),[]);assert.ok(!db.active());
  const book={key:'local-a'},draft={pages:[{text:'天'}]};
  await db.save(book,draft,false);
  (await db.source(book.key)).pages[0].text='水';
  assert.equal((await db.source(book.key)).pages[0].text,'天');
  await assert.rejects(db.save(book,{pages:[]},true));assert.ok(db.temporary(book.key));
  await db.remove(book.key);assert.ok(!db.temporary(book.key));
  await assert.rejects(db.source(book.key));
});

test('批填多页按空行或定格分页，保留原有校字框，正文框按比例复用',()=>{
  const F=J.files,s='天地\n玄黄\n\n宇宙\n洪荒';
  const expected=['天地\n玄黄','宇宙\n洪荒'];
  assert.deepEqual(F.batchText(s,2),{sheets:expected,written:8});
  assert.deepEqual(F.batchText('天、地玄黄。宇宙，洪荒。',2,2,2).sheets,expected);
  assert.deepEqual(F.batchText('天·玄黄。宇宙！',2,2,2).sheets,['天·\n玄黄','宇宙']);
  assert.throws(()=>F.batchText(s,3));
  assert.throws(()=>F.batchText(s,2,0,2));
  const first={w:200,h:300,crop:[10,20,190,280],text:expected[0],direction:'rtl',even:true,count:0,
    boxes:[[[120,20,190,130],[120,130,190,280]],[[10,20,80,130],[10,130,80,280]]]};
  const pages=[first,{...first,w:400,h:600,direction:'rows'}];
  const next=F.applyBatch(pages,expected,first);
  assert.equal(next[0].boxes,first.boxes);assert.equal(next[1].boxes,null);
  assert.deepEqual(next[1].crop,[20,40,380,560]);
  assert.equal(next[1].direction,'rtl');assert.equal(pages[1].direction,'rows');
});
