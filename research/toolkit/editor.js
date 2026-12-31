'use strict';
const $=s=>document.getElementById(s), spec=JSON.parse($('model').textContent), [W,H]=spec.nativeSize;
const singleGlyph=s=>/^(?![々〃])\p{Lo}[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]?$/u.test(s.trim());
const key='autocut:v2:'+spec.caseSHA;const rows=spec.slots;let decisions={},id=rows[0].id,history=[],origin=null,mode=false;const NS='http://www.w3.org/2000/svg';
function safe(s){if(!s||!['jizi.autocut.review.v1','jizi.autocut.review.v2'].includes(s.schema)||s.caseSHA!==spec.caseSHA||s.sourceSHA!==spec.imageSHA256||!s.decisions||Array.isArray(s.decisions)||typeof s.decisions!=='object') throw Error('源图或候选版次不符；拒绝把旧签认套到新字位。原审阅仍可在旧版打开。');
const legacy=s.schema==='jizi.autocut.review.v1';let a=Object.create(null);
for(const [k,v] of Object.entries(s.decisions)){const r=rows.find(o=>o.id===k);
if(!r||!v||!Array.isArray(v.box)||v.box.length!==4||!v.box.every(Number.isInteger)||v.box[0]<0||v.box[1]<0||v.box[2]>W||v.box[3]>H||v.box[0]>=v.box[2]||v.box[1]>=v.box[3]||!['held','accepted','group'].includes(v.state)||typeof v.reading!=='string'||v.reading.length>20||(v.state==='accepted'&&!singleGlyph(v.reading)))throw Error('未识别的 ID/坐标/释字/状态');
if(!legacy&&(!r.positionSHA || v.positionSHA!==r.positionSHA))throw Error('原图字位凭据不同；拒绝替换已有决定。');
a[k]={box:[...v.box],reading:v.reading,state:legacy?'held':v.state,positionSHA:r.positionSHA}}
return a}
function payload(){return {schema:'jizi.autocut.review.v2',sourceSHA:spec.imageSHA256,caseSHA:spec.caseSHA,decisions}}
try{const s=localStorage.getItem(key);if(s)decisions=safe(JSON.parse(s))}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(payload()))}catch{$('status').textContent='本机存储不可用，请导出 JSON。'}}
function record(){history.push(JSON.stringify(decisions));if(history.length>40)history.shift()}
function row(){return rows.find(r=>r.id===id)}
function val(r=row()){return decisions[r.id]||{box:[...r.nativeBox],state:'held',reading:r.labelDraft==='?'?'':r.labelDraft}}
function pick(n){id=n;mode=false;render()}
function setView(a){$('svg').setAttribute('viewBox',a.join(' '))}
function attr(el,name,val){el.setAttribute(name,val)}
function render(){let opts=new DocumentFragment(),boxes=new DocumentFragment();for(let r of rows){let v=val(r),b=v.box;
if(!($('risk').checked&&!r.risk.length&&r.id!==id)){let o=new Option(r.id+' '+(v.reading||'？')+' · '+(v.state==='accepted'?'已签认':v.state==='group'?'共墨留组':r.risk.length?'优先':'待签认'),r.id);opts.append(o)}
let e=document.createElementNS(NS,'rect');for(let [k,z] of Object.entries({x:b[0],y:b[1],width:b[2]-b[0],height:b[3]-b[1],stroke:r.id===id?'#eb4634':v.state==='accepted'?'#259bee':v.state==='group'?'#b478e0':r.risk.length?'#e3ae53':'#58b78a','stroke-opacity':r.id===id?'1':'.70'}))attr(e,k,z);
e.setAttribute('class','box');e.style.strokeWidth=r.id===id?'2.5px':'1.15px';boxes.append(e)}
$('list').replaceChildren(opts);$('list').value=id;$('boxes').replaceChildren(boxes);let r=row(),v=val(r);$('img').src=r.raw;$('reading').value=v.reading;$('info').textContent=r.id+' 原图框 '+v.box.join(', ');$('redraw').textContent=mode?'拖动鼠标框住整字…':'在原图拖出新框';$('status').textContent='共 '+rows.length+' 个候选，已签认 '+Object.values(decisions).filter(d=>d.state==='accepted').length+'；未签认不入库。'}
function mutate(f){record();let d=val();d={box:[...d.box],state:d.state,reading:$('reading').value.trim(),positionSHA:row().positionSHA};f(d);decisions[id]=d;save();render()}
for(let [k,s] of [['ok','accepted'],['group','group'],['hold','held']])$(k).onclick=()=>{if(s==='accepted'&&!singleGlyph($('reading').value)){alert('未确定释字，请先留为待核。');return}mutate(d=>d.state=s)}
$('reading').onchange=()=>mutate(d=>d.state='held');$('redraw').onclick=()=>{mode=!mode;render()};$('undo').onclick=()=>{if(history.length){decisions=JSON.parse(history.pop());save();render()}};$('reset').onclick=()=>{record();delete decisions[id];save();render()};$('risk').onchange=render;
$('list').onchange=e=>pick(e.target.value);
for(let [k,inc] of [['prev',-1],['next',1]])$(k).onclick=()=>{let l=[...$('list').options],i=l.findIndex(o=>o.value===id);pick(l[Math.max(0,Math.min(l.length-1,i+inc))].value)};
$('all').onclick=()=>setView([0,0,W,H]);$('focus').onclick=()=>{let [x,y,X,Y]=val().box,dx=(X-x)*.7,dy=(Y-y)*.55;let x0=Math.max(0,x-dx),y0=Math.max(0,y-dy);setView([x0,y0,Math.min(W,X+dx)-x0,Math.min(H,Y+dy)-y0])};
function point(e){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('svg').getScreenCTM().inverse());return [Math.round(Math.max(0,Math.min(W,p.x))),Math.round(Math.max(0,Math.min(H,p.y)))]}
function nbox(a,b){return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]}
$('svg').onpointerdown=e=>{let p=point(e);if(mode){origin=p;e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault()}else{for(let r of rows){let [x,y,X,Y]=val(r).box;if(x<=p[0]&&p[0]<X&&y<=p[1]&&p[1]<Y){pick(r.id);break}}}};
$('svg').onpointermove=e=>{if(!origin)return;let [x,y,X,Y]=nbox(origin,point(e));for(let [k,v] of Object.entries({x,y,width:X-x,height:Y-y,visibility:'visible'}))attr($('rubber'),k,v)};
$('svg').onpointercancel=()=>{origin=null;attr($('rubber'),'visibility','hidden')};
$('svg').onpointerup=e=>{if(!origin)return;let b=nbox(origin,point(e));origin=null;attr($('rubber'),'visibility','hidden');if(b[2]-b[0]>=3&&b[3]-b[1]>=3){mode=false;mutate(d=>{d.box=b;d.state='held'})}};
if($('showcontext')) $('showcontext').onclick=()=>{let r=row(),b=r.reviewContext;if(!b){let [l,t,R,B]=r.nativeBox;b=[Math.max(0,l-15),Math.max(0,t-15),Math.min(W,R+15),Math.min(H,B+15)]}setView([b[0],b[1],b[2]-b[0],b[3]-b[1]])};
$('exp').onclick=()=>{let u=URL.createObjectURL(new Blob([JSON.stringify(payload(),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='autocut-review-'+spec.caseSHA.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
$('imp').onchange=async e=>{try{let parsed=JSON.parse(await e.target.files[0].text()),d=safe(parsed);record();decisions=d;save();render();if(parsed.schema==='jizi.autocut.review.v1')$('status').textContent+=' 旧版缺逐字凭据，以待核恢复草稿；旧记录不变。'}catch(x){alert(x.message)}};
for(let c of spec.columns){let a=document.createElement('a');a.href=c.contextFile;a.textContent='原图整列 '+c.col+'　';$('cols').append(a)}
$('h').textContent=spec.work;attr($('scan'),'href',spec.url);attr($('scan'),'width',W);attr($('scan'),'height',H);setView([0,0,W,H]);render();
