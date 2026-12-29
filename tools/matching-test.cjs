'use strict';
// Offline. From the project root run node --test tools/matching-test.cjs.
const test=require('node:test'),assert=require('node:assert/strict');
const {resolve,join}=require('node:path'),{existsSync}=require('node:fs');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
const root=resolve(process.argv[2]||join(__dirname,'..'));
const {library}=require(join(root,'build.cjs'));
for(const file of ['compose','ink','render'])require(join(root,'src',file+'.js'));
const sibling=join(__dirname,'matching.js');
require(process.argv[2]&&existsSync(sibling)?sibling:join(root,'src','matching.js'));
const J=globalThis.Jizi,M=J.matching,lib=J.library(library());
const plan=(text,settings={})=>J.compose(lib,text,settings);
const ids=rows=>rows.map(r=>r.g.id);
function check(p,index,options){
  const rows=M.rank(p,index,options),t=p.tokens[index];
  assert.ok(rows.length<=5);
  assert.equal(new Set(ids(rows)).size,rows.length);
  rows.forEach(({g,score,reason},i)=>{
    assert.ok(Number.isFinite(score)&&reason);
    if(i)assert.ok(rows[i-1].score>=score);
    assert.ok(t.allowed.includes(g)&&!t.alternatives.includes(g));
    assert.equal(g.book.script,p.main.script);
  });
  return rows;
}

test('保留原行，换列、句读、空格和缺字阻断接续',()=>{
  const p=plan('山清气爽九秋天，黄菊红茱满泛船。',{book:'shusu'});
  const active=p.tokens[1].g,peer=p.tokens[1].allowed.find(g=>g.book!==p.main);
  assert.ok(peer&&p.tokens[1].linked&&p.tokens[2].linked);
  const rows=check(p,1,{favorites:new Set([peer.id])});
  assert.equal(rows[0].g,active);assert.match(rows[0].reason,/原行/);
  assert.equal(M.score(p.tokens[0].g,active),0);
  assert.equal(M.context(p,6).after,null);
  assert.equal(M.context(p,7).before,null);
  const spaced=plan('山 清，气\n爽𪚥天',{breaks:'pause'});
  for(const i of [0,1,2]){
    assert.equal(M.context(spaced,i).after,null);
    assert.equal(M.context(spaced,i+1).before,null);
  }
  assert.equal(M.context(spaced,3).after.g,null);
  assert.ok(check(spaced,3).every(x=>!x.reason.includes('原行')));
  assert.deepEqual(check(spaced,4),[]);
  for(const index of [-1,99,NaN])assert.deepEqual(M.rank(p,index),[]);
  assert.deepEqual(M.rank(plan('，，。'),0),[]);
});

test('同帖、同册、同书家、同体依次推荐，收藏遵守范围，略过同图与歧义',()=>{
  const p=plan('明',{book:'shusu'}),t=p.tokens[0],chosen=t.g;
  const main={...p.main,album:'album'},other={...main,album:'other'};
  const peer={...other,artist:'乙'},wrong={...peer,script:'草书'};
  p.main=main;
  const g=(id,book)=>({...chosen,id,book,png:id});
  const home=g('home',main),album=g('album',{...main}),hand=g('same',other),borrow=g('peer',peer);
  const ambiguous=g('other-reading',main);
  t.g=home;t.alternatives=[ambiguous];
  t.allowed=[borrow,ambiguous,g('wrong-script',wrong),hand,album,home,{...home,id:'reprint'},home];
  const before=t.allowed.map(r=>r.id);
  assert.deepEqual(ids(check(p,0)),['home','album','same','peer']);
  assert.deepEqual(ids(check(p,0,{limit:2,excludeCurrent:true})),['album','same']);
  assert.deepEqual(ids(check(p,0,{favorites:['peer'],limit:1})),['peer']);
  assert.deepEqual(ids(check(p,0,{limit:0})),[]);
  p.mode='works';
  assert.deepEqual(ids(check(p,0,{favorites:['peer']})),['home','album','same']);
  p.mode='strict';
  assert.deepEqual(ids(check(p,0)),['home']);
  assert.deepEqual(t.allowed.map(r=>r.id),before);
});

test('原帖、独立字库、繁简异体与十余种书体，在范围内给出可复现的推荐',()=>{
  const sample='清风明月，發髮雲裏。';
  for(const settings of [{book:'shusu'},{book:'shusu',mode:'strict'},{book:'shusu',mode:'works'},
    {book:'mi'},{useStyles:true},...[...new Set(lib.books.map(b=>b.script))].map(script=>({script}))]){
    const p=plan(sample,settings);
    for(const [i,t] of p.tokens.entries()){
      const rows=check(p,i,{limit:99});
      assert.equal(!!rows.length,!!t.allowed.length);
      assert.deepEqual(ids(rows),ids(check(p,i)));
      if(settings.mode==='strict')assert.ok(rows.every(({g})=>g.book===p.main));
      if(settings.mode==='works')assert.ok(rows.every(({g})=>J.compatible(g.book,p.main)));
    }
  }
  const one=plan('一江春水',{book:'shusu'});
  assert.ok(check(one,0).every(({g})=>g.w*1.3>=g.h));
});

function stroke(id,{width=10,shade=255,slope=0,split=false}={}){
  const w=64,h=80,rgba=new Uint8ClampedArray(w*h*4),buf=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const center=Math.round(w/2+(y-h/2)*slope);
    if(x<center-width/2||x>=center+width/2||split&&x===center&&y>4&&y<h-5)continue;
    const i=y*w+x;
    buf[i]=shade;rgba[4*i+3]=shade;
  }
  const g={id,w,h,book:lib.works[0],line:id,real:true,order:1,m:J.scan.metrics({buf,w,h})};
  return {g,rgba};
}
function analyse({g,rgba}){return M.measure(g,rgba,g.w,g.h)}

test('辨别笔画方向、粗细、墨色与笔间细白，按原始墨迹细排，取样不改变自动打分',()=>{
  const above=stroke('above'),below=stroke('below'),same=stroke('same'),bold=stroke('bold',{width:20}),
    pale=stroke('pale',{shade:110}),dry=stroke('dry',{split:true}),oblique=stroke('oblique',{slope:.4});
  const base=M.score(above.g,below.g);
  assert.ok(base>M.score(above.g,oblique.g));
  const top=analyse(above),angled=analyse(oblique);
  assert.ok(angled.lean>top.lean&&angled.leave>top.leave&&angled.enter>top.enter);
  analyse(below);
  // Give all choices the same coarse metadata so only sampled pixels differ.
  const pool=[bold,pale,dry,same].map(s=>({...s,g:{...s.g,m:above.g.m}}));
  const token={allowed:pool.map(s=>s.g),alternatives:[]};
  const tokens=[{g:above.g},token,{g:below.g}];
  const p={tokens,columns:[tokens],main:above.g.book,mode:'strict'};
  assert.equal(M.rank(p,1)[0].g.id,'bold');
  const [b,l,d,s]=pool.map(analyse);
  assert.ok(b.width>s.width&&l.tone<s.tone&&d.dry>s.dry);
  const rows=M.rank(p,1);
  assert.equal(rows[0].g.id,'same');
  assert.ok(rows.slice(1).every(r=>r.score<rows[0].score));
  assert.equal(M.score(above.g,below.g),base);
  assert.equal(M.measure(above.g,[],1,1),null);
  assert.equal(M.measure(above.g,new Uint8ClampedArray(4),1,1),null);
  assert.equal(M.score(null,below.g),0);
});

test('字例解码可中止，失败时仍有静态排序，同一批样本复用一次取样',async()=>{
  const p=plan('之以不而',{book:'shusu'}),original=ids(p.tokens);
  const renderer=J.renderer({create:createCanvas,load:loadImage,Path:Path2D});
  const reads=[],sizes=[];
  const create=(w,h)=>{sizes.push([w,h]);return createCanvas(w,h)};
  const source={image:g=>{reads.push(g.id);return renderer.image(g)}};
  assert.equal(await M.sample(p,0,source,create,()=>true),null);
  assert.equal(reads.length,0);
  assert.equal(await M.sample(p,0,source,create,()=>reads.length>0),null);
  assert.ok(reads.length>0&&reads.length<=8);
  reads.length=0;
  const rows=await M.sample(p,0,source,create);
  assert.equal(rows.length,5);
  assert.equal(reads.length,new Set(reads).size);
  assert.ok(reads.length>20);
  assert.ok(sizes.length===1&&sizes[0].every(n=>n<=128));
  assert.deepEqual(ids(rows),ids(check(p,0)));
  reads.length=0;
  const filtered=await M.sample(p,0,source,create,undefined,{excludeCurrent:true,limit:3});
  assert.ok(filtered.length===3&&!ids(filtered).includes(original[0]));
  assert.equal(reads.length,0);
  assert.deepEqual(ids(plan('之以不而',{book:'shusu'}).tokens),original);
  const fail=plan('秋月',{book:'shusu'});
  const fallback=await M.sample(fail,0,{image:()=>Promise.reject(Error('offline'))},create);
  assert.deepEqual(ids(fallback),ids(check(fail,0)));
});
