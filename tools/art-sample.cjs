'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');

// Output the same paths, layers, provenance and drafts as the viewer.
// Use originals only, including for the separate signature and seals.
module.exports=async function artSamples(J,lib,paint,dir,save){
  assert.equal(typeof J.matching?.score,'function','样稿与页面都需要加载字势匹配');
  const verse='空山新雨后，天气晚来秋。';
  const mi='山清气爽九秋天，黄菊红茱满泛船。\n千里结言宁有后，群贤毕至猥居前。';
  const seal={sign:'山水清音',lead:'清風',name:'山水',leisure:'自在',signScript:'行书'};
  const pieces=[
    ['随文-天朗气清','天朗气清，惠风和畅。','natural',{book:'lanting'},
      {...seal,format:'free',frame:3,mat:'#93816c'}],
    ['条幅-举酒属客','举酒属客，诵明月之诗。','open',{book:'zhaoBi',breaks:'flow',limit:10},
      {...seal,format:'strip',frame:3,leisure:'',mat:'#b59d76'}],
    ['对联-海为龙世界','海为龙世界，天是鹤家乡。','calm',{book:'liRui'},
      {...seal,format:'couplet',frame:3,mat:'#99876b'},'#f2dcbd'],
    ['扇面-山居秋暝',verse+'\n明月松间照，清泉石上流。','natural',{mode:'script'},
      {...seal,format:'fan',signSize:46,sealSize:46}],
    ['斗方-月出东山','月出于东山之上，徘徊于斗牛之间。','natural',{book:'zhaoBi'},
      {...seal,format:'square',frame:2,mat:'#798678',lead:'',leisure:'',sign:'清风'}],
    ['横卷-蜀素帖节选',mi,'cursive',{book:'shusu',limit:4},
      {...seal,format:'scroll',frame:3,mat:'#9f8360'}]
  ];
  const studies=[['米芾优先','auto'],['同帖优先','single'],['行气优先','flow']].map(([title,strategy])=>
    [title,verse,'natural',{mode:'script',script:'行书',strategy,preferMi:strategy==='auto'},{}]);
  async function piece(folder,[name,text,manner,o,design,paper='rice']){
    const work=J.workState({text,options:{mode:'strict',manner,...o},design,paper});
    const {options,edits}=work;
    const plan=J.compose(lib,text,options,edits),l=J.paperLayout(lib,plan,options,edits,work.design);
    assert.equal(plan.stats.missing+plan.stats.style,0,name);
    if(options.mode==='strict')assert.equal(plan.stats.primary,plan.tokens.length,name);
    assert.deepEqual(l.art?.problems||[],[],name);
    assert.ok(l.art?.layers.every(z=>!z.plan.stats.style)??true,name);
    const paths=await paint.outlines(l),svg=J.sheetSVG(plan,l,paths,{paper});
    const scale=Math.min(5,3000/Math.max(l.w,l.h));
    const cv=await paint.draw(l,{paper,scale,vector:true});
    const credit='矢量描摹。'+J.attribution(plan)+J.layerCredit(l);
    const out=suffix=>path.join(folder,name+suffix);
    save(out('.png'),Buffer.from(J.creditPNG(cv.toBuffer('image/png'),credit)));
    save(out('.svg'),Buffer.from(svg));
    save(out('-透明.svg'),Buffer.from(J.sheetSVG(plan,l,paths,{paper:'clear'})));
    const info={...J.evidence(plan,l),paperColor:paper};
    save(out('-出处.json'),Buffer.from(JSON.stringify(info,null,2)+'\n'));
    save(out('.jizi-work.json'),Buffer.from(JSON.stringify(J.packWork(work),null,2)+'\n'));
    console.log(name,plan.main.name,cv.width,cv.height,plan.stats.links);
    return {cv,credit};
  }
  for(const folder of ['幅式与款印','三稿对照'])fs.mkdirSync(path.join(dir,folder),{recursive:true});
  const cv=createCanvas(2400,1540),ctx=cv.getContext('2d');
  ctx.fillStyle='#e2ddd1';ctx.fillRect(0,0,cv.width,cv.height);ctx.scale(2,2);
  const areas=[[24,24,336,372],[376,24,154,406],[550,24,286,406],
    [21,455,728,291],[839,24,337,372],[764,420,412,310]];
  const notes=[];
  for(const [n,entry] of pieces.entries()){
    const {cv:image,credit}=await piece('幅式与款印',entry),[x,y,w,h]=areas[n];
    const k=Math.min(w/image.width,h/image.height);
    ctx.drawImage(image,x+(w-image.width*k)/2,y+(h-image.height*k)/2,image.width*k,image.height*k);
    notes.push(credit);
  }
  save('幅式与款印.png',Buffer.from(J.creditPNG(cv.toBuffer('image/png'),notes.join('\n\n'))));
  for(const entry of studies)await piece('三稿对照',entry);
  save('使用说明.txt',Buffer.from([
    '集字 · 离线例稿','',
    '把 .jizi-work.json 交给「作品夹 → 打开本地稿件」继续编排。也可直接查看 PNG、SVG 和逐字出处。',
    '「三稿对照」取同一句王维诗，对照主帖和原连排。「幅式与款印」保留纸色和款印，也有透明底 SVG。',
    '三稿和纸幅示范均使用内置原帖。作品夹按当前书架重新排字，请用同一版集字复现。成品以对应 SVG 为准。',
    '「导入练习」是字帖包，用「导入字帖」打开。档案中的来源信息随字形保留。',
    '示印仅供演示。图版来源与使用条件见各作品的出处清单和 SVG 元数据。',
    'https://github.com/S4kuzy0/jizi',''
  ].join('\n')));
};
