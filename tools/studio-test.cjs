'use strict';
// Run with npm test after installing the pinned development dependencies.
const assert=require('node:assert/strict'),test=require('node:test');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
const {library}=require('../build.cjs');
for(const m of ['compose','layout','matching','artwork','vector','render','journal'])require('../src/'+m+'.js');
const J=globalThis.Jizi,lib=J.library(library());
const paint=J.renderer({create:createCanvas,load:loadImage,Path:Path2D});
const plan=(text,options={},edits={})=>J.compose(lib,text,options,edits);
const body='江上清风，山间明月。\n白露横江，水光接天。';
const opening='山清气爽九秋天，黄菊红茱满泛船。';
const stamps={sign:'山水清音',lead:'清風',name:'山水',leisure:'自在'};
const styles=['natural','calm','open','cursive'],methods=['auto','single','flow'];
const nearly=(a,b,err=1e-5)=>assert.ok(Math.abs(a-b)<err,a+' 相差 '+b);
const pick=p=>p.tokens.map(t=>t.g?.id);
function paper(text,d={},opt={},edits={}){
  const cfg={...opt,format:d.format},p=plan(text,cfg,edits);
  return [p,J.paperLayout(lib,p,cfg,edits,d)];
}

test('原帖题名、全文、重文号和款识全部转成可重建的独立轮廓',()=>{
  const b=lib.works.find(book=>book.key==='zhaoBi');
  const {alpha}=require('./svg-pack.cjs');
  assert.equal(b.script,'行书');assert.equal(b.artist,'赵孟頫');
  assert.equal(b.rows.length,935);assert.equal(b.lines.length,81);
  assert.equal(b.rows.filter(r=>r[0]==='〻').length,7);
  assert.equal(Object.keys(b.outlines).length,b.rows.length);
  for(const [,line,n] of b.rows){
    const g=lib.byId.get('zhaoBi/'+line+'/'+n);
    const ink=J.traceInk(alpha(g),g.w,g.h);
    assert.deepEqual(ink,b.outlines[line+'/'+n]);
    assert.match(ink.d,/^M[0-9 .MLQZ]+Z$/);
    assert.ok(ink.opacity>0);
  }
  const p=plan('舞幽壑之潜蛟',{script:'行书',strategy:'flow'});
  assert.equal(p.stats.links,5);
  assert.ok(p.tokens.every(t=>t.g.book===b));
  const poem=plan('床前明月光，疑是地上霜。举头望明月，低头思故乡。',{script:'行书'});
  assert.equal(poem.stats.missing,0);assert.equal(poem.stats.style,0);
  assert.equal(poem.tokens[10].g.book.key,'zhaoBi');
});

test('三稿按实际连排和本帖覆盖择帖，遵守手选书家、书体和严格范围',()=>{
  const text='一花一世界';
  const options={script:'行书'};
  const [mi,one,flow]=methods.map(strategy=>plan(text,{...options,strategy}));
  assert.equal(mi.main.artist,'米芾');
  const real=one.plans.filter(p=>p.book.real&&p.book.script===options.script&&p.coverage===text.length);
  assert.ok(real.length>1);
  assert.equal(one.stats.primary,Math.max(...real.map(p=>p.hit)));
  const chosen=flow.plans.find(p=>p.book===flow.main);
  assert.equal(chosen.sequence,Math.max(...flow.plans.filter(p=>real.some(x=>x.book===p.book)).map(p=>p.sequence)));
  assert.ok(flow.stats.links>=1);
  for(const strategy of methods){
    const p=plan(body,{strategy,artist:'赵孟頫',script:'行书',mode:'strict'});
    assert.equal(p.main.artist,'赵孟頫');
    assert.ok(p.tokens.every(t=>!t.g||t.g.book===p.main&&t.g.book.script==='行书'));
    const c=plan(opening,{strategy,book:'shusu'});
    assert.equal(c.main.key,'shusu');
    assert.ok(c.stats.links>=8);
  }
});

test('书体菜单的预报覆盖三种策略、两种字库设置和限范围取字',()=>{
  for(const strategy of methods)for(const mode of ['strict','works','script'])for(const useStyles of [false,true]){
    const options={strategy,mode,useStyles,format:'fan'};
    const text='明月清风舞，明月松间照。';
    for(const [script,{missing,book}] of plan(text,options).scriptCounts){
      const result=plan(text,{...options,script});
      assert.equal(result.stats.missing,missing,strategy+mode+script);
      assert.equal(result.main.key,book.key);
      assert.ok(result.tokens.every(t=>!t.g||result.main.script===t.g.book.script));
    }
  }
});

test('锁字后再排一稿可复现，跨书体重排不会混入旧字',()=>{
  const p=plan(body),e={1:{id:p.tokens[1].g.id,locked:true,size:1.13,x:-2,y:3}};
  const choices=new Set();
  for(let edition=0;edition<8;edition++){
    const next=plan(body,{edition},e);
    assert.equal(next.tokens[1].g.id,e[1].id);
    assert.deepEqual(pick(next),pick(plan(body,{edition},e)));
    choices.add(JSON.stringify(pick(next)));
  }
  assert.ok(choices.size>1);
  assert.notEqual(plan(body,{script:'隶书'},e).tokens[1].g?.id,e[1].id);
});

test('四种章法改变留白、字势与行轴，保留原字比例和原行位置',()=>{
  const p=plan(opening,{book:'shusu'}),changed=new Set();
  for(const manner of styles){
    const l=J.layout(p,{manner});
    changed.add(l.axes.join(',')+' '+l.w+' '+l.h);
    for(const [i,item] of l.items.entries()){
      nearly(item.w/item.h,item.g.w/item.g.h);
      if(item.t.linked){
        const prev=l.items[i-1];
        nearly(item.k,prev.k);
        nearly(item.x-prev.x,(item.g.x-prev.g.x)*item.k);
        nearly(item.y-prev.y,(item.g.y-prev.g.y)*item.k);
      }
    }
  }
  assert.equal(changed.size,4);
});

function corners(p){
  const a=(p.angle||0)*Math.PI/180;
  return [-1,1].flatMap(i=>[-1,1].map(j=>[
    p.x+p.w/2+i*p.w/2*Math.cos(a)-j*p.h/2*Math.sin(a),
    p.y+p.h/2+j*p.h/2*Math.cos(a)+i*p.w/2*Math.sin(a)
  ]));
}
test('随文、斗方、条幅、扇面、对联和横卷都能点中原字，款印完全落在纸上',()=>{
  for(const format of Object.keys(J.formats))for(const manner of styles){
    const [p,l]=paper(opening,{...stamps,format,frame:4},{book:'shusu',manner});
    assert.ok(!p.stats.missing);
    assert.deepEqual(l.art.problems,[]);
    assert.equal(l.art.layers.length,4);
    assert.equal(l.art.paper.length,format==='couplet'?2:1);
    assert.equal(l.seals.length,3);
    if(format==='fan')assert.ok(l.items.some(x=>Math.abs(x.angle)>1));
    const context=createCanvas(1,1).getContext('2d'),region=new Path2D(l.art.paper.join(''));
    for(const item of [...J.artGlyphs(l),...l.seals]){
      if(item.g)nearly(item.w/item.h,item.g.w/item.g.h);
      for(const [x,y] of corners(item))assert.ok(context.isPointInPath(region,x,y),format+' '+manner+' '+item.t?.ch+' '+x+' '+y);
    }
    for(const item of l.items)assert.equal(J.hit(l,item.x+item.w/2,item.y+item.h/2),item.t.index);
  }
});

test('矢量及 PNG 共用纸色、印色、朱白文、几何与题款来源，透明版不带装裱',async()=>{
  const [p,l]=paper(body,{...stamps,format:'fan',frame:3,width:56,height:24,mat:'#779878',sealColor:'#bf372a'},{book:'chibi'});
  const inks=await paint.outlines(l);
  const xml=J.sheetSVG(p,l,inks,{paper:'#f6eecb'});
  const plain=J.sheetSVG(p,l,inks);
  assert.match(xml,/width="56cm" height="24cm"/);
  assert.match(xml,/<g id="paper"><path fill="#779878"/);
  assert.match(xml,/fill="#f6eecb"/);assert.match(xml,/fill="#bf372a"/);
  assert.ok(!plain.includes('id="paper"'));
  for(const k of ['lead','name','sign','leisure'])assert.ok(plain.includes('id="layer-'+k+'"'));
  assert.doesNotMatch(xml+plain,/NaN|Infinity|undefined|<text|<image|data:image/);
  assert.equal([...plain.matchAll(/<path /g)].length,p.tokens.length+4+3);
  const info=J.evidence(p,l);
  assert.equal(info.additions.length,4);
  for(const a of info.additions)assert.ok(a.characters.every(x=>x.reference&&x.artist&&x.source));
  assert.equal(info.additions.find(a=>a.role==='姓名章').cut,'白文');
  assert.equal(info.additions.find(a=>a.role==='引首章').cut,'朱文');
  for(const type of ['clear','#f6eecb']){
    const cv=await paint.draw(l,{scale:1.5,vector:true,paper:type});
    const c=cv.getContext('2d'),data=c.getImageData(0,0,cv.width,cv.height).data;
    if(type==='clear')assert.equal(data[3],0);
    else assert.deepEqual(Array.from(data.slice(0,4)),[0x77,0x98,0x78,255]);
    assert.ok(data.some((v,i)=>i%4===0&&v>166&&data[i+1]<85&&data[i+3]>200));
  }
});
test('款印缺字时整层留待核对，正文与其他款印不受影响',()=>{
  const [p,l]=paper(body,{...stamps,lead:'山𠀀',sign:'𠀀水'});
  assert.ok(l.art.problems.some(s=>s.includes('引首')&&s.includes('𠀀')));
  assert.ok(l.art.problems.some(s=>s.includes('落款')&&s.includes('𠀀')));
  assert.deepEqual(l.art.layers.map(a=>a.key),['name','leisure']);
  assert.equal(J.evidence(p,l).characters.length,p.tokens.length);
  assert.deepEqual(pick(p),pick(plan(body)));
  assert.ok(J.layerCredit(l).includes('姓名章'));
});
test('稿件往返只留正文、款印和调整数据，拦截错误格式，限制色值和尺寸',()=>{
  const obj=J.packWork({text:'江上',options:{strategy:'flow',edition:4},design:{format:'fan',width:1e-300,
    mat:'" onload="alert(1)',frame:-9,sign:'A'.repeat(100)},edits:{0:{id:'article',locked:true,y:123456,png:'scan'},'0.5':{}},
    paper:'url(#abc)',vector:true,source:'private'});
  assert.deepEqual(J.unpackWork(JSON.parse(JSON.stringify(obj))),obj.work);
  assert.equal(obj.work.design.width,3);
  assert.equal(obj.work.design.frame,0);
  assert.equal(obj.work.design.sign.length,24);
  assert.equal(obj.work.edits[0].y,36);
  assert.doesNotMatch(JSON.stringify(obj),/png|private|onload|0\.5|scan/);
  assert.throws(()=>J.unpackWork({version:1,work:{}}));
  assert.throws(()=>J.packWork({text:'天'.repeat(1601)}));
});
function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
}
test('连续拖动一次撤回，重做、分支、跨页面草稿、收藏与容量上限',()=>{
  const store=storage();let time=30;
  const open=()=>J.journal(store,()=>time+=65);
  const h=open(),first={text:'青山'};
  h.record(first);assert.equal(h.draft,null);
  for(let n=0;n<15;n++)h.record({...first,options:{tracking:n+1}},'tracking');
  assert.equal(h.move(-1).options.tracking,0);assert.equal(h.back,false);
  assert.equal(h.move(1).options.tracking,15);
  h.move(-1);h.record({text:'白云'});assert.equal(h.forward,false);
  h.save('青',first);h.favorite('a');
  const k=open();assert.equal(k.pending,true);k.record({text:'首页'});
  assert.equal(k.draft.work.text,'白云');
  assert.deepEqual(k.favorites,['a']);
  k.record({text:'新题'});assert.equal(k.versions[0].work.text,'白云');assert.equal(k.pending,false);
  k.favorite('a');assert.equal(k.favorites.length,0);
  for(let i=k.versions.length;i<24;i++)k.save('存稿',first);
  assert.throws(()=>k.save('太多',first),/24/);
  for(let i=0;i<100;i++)k.record({text:String(i)});
  let n=0;while(k.move(-1))n++;assert.equal(n,64);
  k.clearDraft();assert.equal(open().draft,null);
});
test('缺字按书体和原句去重，保留重复字位置，严格模式和字库整篇不入统计',()=>{
  const store=storage(),h=J.journal(store);
  const p=plan('江𠀀𠀀',{script:'行书'});
  assert.ok(h.track(p));assert.ok(!h.track(p));
  assert.equal(h.gaps.find(r=>r.ch==='𠀀').count,2);
  assert.ok(!h.track(plan('山𠀀',{book:'shusu',mode:'strict'})));
  assert.ok(!h.track(plan('风𠀀',{book:'wang'})));
  assert.ok(h.track(plan('风𠀀',{script:'隶书'})));
  const again=J.journal(store);
  assert.equal(again.gaps.filter(r=>r.ch==='𠀀').length,2);
  again.clearGaps();assert.deepEqual(J.journal(store).gaps,[]);
});
test('存储受限可撤回，损坏的本机记录不会被新草稿覆盖',()=>{
  const denied=J.journal({getItem:()=>null,setItem:()=>{throw Error('QuotaExceeded')}});
  denied.record({text:'山'});denied.record({text:'水'});
  assert.equal(denied.persisted,false);assert.equal(denied.move(-1).text,'山');
  let count=0;
  const broken=J.journal({getItem:()=>'{',setItem:()=>count++});
  broken.record({text:'清'});broken.record({text:'明'});
  assert.equal(count,0);assert.equal(broken.blocked,true);
});
