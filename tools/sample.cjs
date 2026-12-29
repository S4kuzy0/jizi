'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
const {library}=require('../build.cjs');
require('../src/compose.js');require('../src/examples.js');require('../src/layout.js');require('../src/vector.js');require('../src/render.js');
require('../src/matching.js');require('../src/artwork.js');require('../src/journal.js');
require('../src/ink.js');require('../src/book-files.js');
const J=globalThis.Jizi,lib=J.library(library());
const paint=J.renderer({create:createCanvas,load:loadImage,Path:Path2D});
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..','示例'));
function save(name,bytes){
  const file=path.join(dir,name);
  if(fs.existsSync(file)&&fs.readFileSync(file).equals(bytes))return;
  fs.writeFileSync(file,bytes,{flag:'wx'});
}
async function sample(name,text,types,options={}){
  const plan=J.compose(lib,text,options),geometry=J.layout(plan);
  if(plan.stats.style||plan.stats.missing)throw Error('示例只使用原帖 '+name+' '+plan.tokens.filter(t=>!t.g).map(t=>t.ch).join(''));
  for(const [paper,scale,label] of types){
    const canvas=await paint.draw(geometry,{paper,scale,vector:true});
    const image=Buffer.from(J.creditPNG(canvas.toBuffer('image/png'),'矢量描摹。'+J.attribution(plan)));
    save(name+label+'.png',image);
    console.log(name+label,canvas.width,canvas.height,image.length);
  }
  const paths=await paint.outlines(geometry);
  save(name+'.svg',Buffer.from(J.sheetSVG(plan,geometry,paths)));
  const data=J.evidence(plan,geometry);
  save(name+'-出处.json',Buffer.from(JSON.stringify(data,null,2)+'\n'));
}
// Compare original scripts at one glance. Only the caption uses a system font.
async function overview(scale=2){
  const choices=[
    ['shiGu','于水一方'],['zhaoZhuan','万物中和'],['xiGang','风花雪月'],['liuFen','口诀手授'],
    ['ting','上有黄庭'],['liuSmall','千变万化'],['chibi','江上清风'],['guan','如心如愿'],
    ['qian','云腾致雨'],['wenCao','三月韶华'],['yong','天地玄黄']
  ];
  const width=160, w=width*choices.length+100, h=795,items=[],credits=[],labels=[];
  for(const [i,[book,text]] of choices.entries()){
    const plan=J.compose(lib,text,{book,mode:'strict'}),line=J.layout(plan);
    if(plan.stats.primary!==4||!plan.main.real)throw Error('总览缺字 '+text);
    const x=w-50-width*(i+.5),top=Math.min(...line.items.map(p=>p.y));
    const base=Math.max(...line.items.map(p=>p.y+p.h));
    const k=Math.min(1.18,440/(base-top),118/Math.max(...line.items.map(p=>p.w)));
    for(const p of line.items)items.push({...p,x:x+(p.x-line.axes[0])*k,y:377+(p.y-(top+base)/2)*k,w:p.w*k,h:p.h*k});
    credits.push(J.attribution(plan));
    labels.push({x,text,book:plan.main});
  }
  const cv=await paint.draw({w,h,items},{paper:'rice',scale,vector:true}),c=cv.getContext('2d');
  c.setTransform(scale,0,0,scale,0,0);
  const line=(x,y,x2,y2)=>{c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()};
  c.textBaseline='middle';c.textAlign='left';c.fillStyle='#252820';
  c.font='bold 38px SimSun';c.fillText('集 字',58,65);
  c.font='22px SimSun';c.fillStyle='#98412b';c.fillText('古 帖 试 样',182,68);
  c.textAlign='right';c.font='18px SimSun';c.fillStyle='#635848';c.fillText('自右向左  ·  每列取自同一件原帖',w-58,69);
  c.strokeStyle='#a29379';c.lineWidth=1;line(54,110,w-54,110);line(54,644,w-54,644);
  c.textAlign='center';
  for(const [i,{x,text,book}] of labels.entries()){
    if(i){c.strokeStyle='#d8cdb6';line(x+width/2,137,x+width/2,617)}
    c.font='bold 23px SimSun';c.fillStyle='#973721';c.fillText(book.script,x,684);
    c.font='21px SimSun';c.fillStyle='#34352c';c.fillText(book.artist,x,718);
    c.font='16px SimSun';c.fillStyle='#706957';c.fillText(text,x,751);
  }
  save('书体总览.png',Buffer.from(J.creditPNG(cv.toBuffer('image/png'),credits.join('\n\n'))));
}
// Two original strips from a single couplet, for a portable import exercise.
async function practice(){
  const b=lib.works.find(work=>work.key==='fanKai'),pages=[];
  for(const line of b.lines){
    const [number,col,,,,text,jpg]=line;
    const raw=Buffer.from(jpg,'base64'),img=await loadImage(raw);
    const {width:w,height:h}=img,cv=createCanvas(w,h),ctx=cv.getContext('2d');
    ctx.drawImage(img,0,0);
    const page={image:'data:image/jpeg;base64,'+jpg,number,source:b.name+'第'+col+'联.jpg',text,
      w,h,crop:[0,0,w,h],direction:'rtl',count:0,tone:'black',level:0,seals:true,mount:true,even:false};
    const rows=J.files.transcription(page),mask=J.files.mask(cv,page);
    page.boxes=J.scan.regions(mask,page,rows);
    if(page.boxes.flat().some(cell=>!J.scan.glyph(mask,cell)))throw Error('校字练习缺字');
    pages.push(page);
  }
  const backup=J.files.backup({name:b.name+' · 导入练习',artist:b.artist,script:b.script,
    note:b.credit+'。从第 1 页裁为两图。'+b.url+' '+b.licence,pages});
  save('导入练习-樊增祥七言联.jizi.json',Buffer.from(await backup.arrayBuffer()));
}
async function main(){
  fs.mkdirSync(dir,{recursive:true});
  const studio=()=>require('./art-sample.cjs')(J,lib,paint,dir,save);
  if(process.argv.includes('--art'))return studio();
  if(process.argv.includes('--overview'))return overview(1);
  await practice();
  if(process.argv.includes('--practice'))return;
  await overview();
  await sample('山茶花','山茶花',[['rice',4,''],['clear',4,'-透明']],{preferMi:false});
  for(const [name,phrase] of [['山居秋暝节选-同体行书','空山新雨后'],['春暖花开-同体行书','春暖花开'],
    ['望庐山瀑布节选-同体楷书','飞流直下三千尺'],['春夜喜雨节选-同体楷书','好雨知时节']]){
    const [s,book]=J.examples.find(([text,,,mode])=>mode==='script'&&text.startsWith(phrase));
    await sample(name,s,[['rice',s.length>12?2:3,'']],phrase==='空山新雨后'?{}:{book,mode:'script'});
  }
  await sample('清风著书','清风著书',[['rice',4,'']],{script:'隶书'});
  await sample('天地玄黄-章草','天地玄黄',[['rice',4,'']],{book:'yong'});
  await sample('天地玄黄-行草','天地玄黄',[['rice',4,'']],{book:'qian'});
  await sample('上有黄庭-楷书','上有黄庭',[['rice',4,'']],{book:'ting'});
  for(const [name,text,book] of [
    ['如心如愿-管道昇','如心如愿','guan'],
    ['风花雪月-奚冈','风花雪月','xiGang'],
    ['万物中和-赵之谦','万物中和','zhaoZhuan'],
    ['清旷-陈鸿寿','所得乃清旷，但取不磷缁。','chenLi'],
    ['读书炼句-钱大昕','读书心细，炼句功深。','qianLi'],
    ['画堂终日-赵雍','画堂终日','yongPoem'],
    ['笔华开四时-黄易','笔华开四时','huangYi'],
    ['琴鹤-杨沂孙','琴傳數世桼文斷，鶴養多年丹頁深。','yangKai'],
    ['口诀手授-郑板桥','口诀手授','liuFen'],
    ['三月韶华-文徵明','三月韶华过雨浓，暖蒸花气日溶溶。','wenCao'],
    ['满袖天香-文徵明','满袖天香','wenRun'],
    ['于水一方-王澍','于水一方','shiGu'],
    ['千变万化-刘墉','千变万化','liuSmall'],
    ['春江晚景-苏轼','春江晚景','hanshi'],
    ['寒食-苏轼','春江欲入户，雨势来不已。','hanshi'],
    ['松风夜雨-黄庭坚','松风夜雨','songFeng'],
    ['阶庭兰玉-颜真卿','阶庭兰玉','jiZhi'],
    ['疾风劲草-欧阳询','疾风劲草','huangfu'],
    ['飞花醉月-林则徐','飞花醉月','lin'],
    ['苦茗一杯-郑板桥','苦茗一杯','moLan'],
    ['春星-吴作樟','晴水流花径，春星带学堂。','wuCao'],
    ['春深犹寒-草书','春深犹寒','letter2']
  ])await sample(name,text,[['rice',text.length>7?2.6:4,'']],{book});
  // These examples use just one original, including the cursive poem and
  // both copies of the couplet. Retain their individual evidence files.
  for(const [name,book,text,scale] of [
    ['海为龙世界-吕世宜','lvSea','海为龙世界，天是鹤家乡。',2.8],
    ['海为龙世界-李瑞清','liRui','海为龙世界，天是鹤家乡。',2.8],
    ['守之以一-苏轼','suYang','守之以一，养之以和。',3],
    ['如人饮水-董其昌','dongLun','如人饮水，冷暖自知。',3],
    ['细雨茶烟-汪士慎','wangTea','方床石鼎高情远，细雨茶烟清昼迟。',2.4],
    ['雨后渐凉-赵孟頫','letter9','雨后渐凉，山中气当已寒。',2.6],
    ['花气薰人帖-黄庭坚','huaQi','花气薰人欲破禅，心情其实过中年。\n春来诗思何所似，八节滩头上水船。',2],
    ['山雨溪云-邓文原','dengSong','山雨溪云散墨痕，松风清坐息尘根。\n笔端悟得真三昧，便是如来不二门。',2],
    ['千字文节选-祝允明','zhuKai','寒来暑往，秋收冬藏。\n闰余成岁，律吕调阳。\n云腾致雨，露结为霜。\n金生丽水，玉出昆冈。',2.2],
    ['晨钟暮鼓-孛术鲁翀','boSong','晨钟暮鼓',4],
    ['古雅遒媚-王澍','wangShuCao','古雅遒媚',4]
  ])await sample(name,text,[['rice',scale,'']],{book,mode:'strict'});
  for(const [title,book,opening] of [
    ['寒食雨其二-苏轼','hanshi','春江欲入户，雨势来不已。小屋'],
    ['兰亭序节选-王羲之','lanting','是日也，天朗气清'],
    ['松风阁节选-黄庭坚','songFeng','夜雨鸣廊到晓悬，相看']
  ]){
    const [text]=J.examples.find(([t,k])=>k===book&&t.startsWith(opening));
    await sample(title,text,[['rice',1.6,'']],{book,mode:'strict'});
  }
  await sample('江上清风','江上清风，山间明月。\n白露横江，水光接天。',[['rice',1.45,'']]);
  await studio();
}
main().catch(err=>{console.error(err);process.exitCode=1});
