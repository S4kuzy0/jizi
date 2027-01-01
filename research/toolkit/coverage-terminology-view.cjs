'use strict';
const fs=require('node:fs'),p=require('node:path'),A=require('node:assert/strict'),{sha}=require('./coverage-core.cjs'),{pathToFileURL}=require('node:url');
const real=x=>fs.realpathSync.native(x),inside=(a,b)=>{const r=p.relative(b,a);return r===''||(!p.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+p.sep));};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(d,n){let a=real(p.join(d,n));A(inside(a,d)&&fs.statSync(a).isFile()&&fs.statSync(a).size<=64*1024*1024);return fs.readFileSync(a);}
function checked(dir,kind){dir=real(dir);const report=read(dir,'report.json'),html=read(dir,'index.html'),receipt=JSON.parse(read(dir,'receipt.json'));A.equal(receipt.schema,kind);A.equal(sha(report),receipt.reportSHA);A.equal(sha(html),receipt.htmlSHA);return {dir,report:JSON.parse(report),html:html.toString('utf8'),receipt};}
function guardedTarget(name,roots){const raw=p.resolve(name),target=p.join(real(p.dirname(raw)),p.basename(raw));A(!roots.some(r=>inside(target,r)),'output inside sealed evidence');for(let x=p.dirname(target);;x=p.dirname(x)){A(!(fs.existsSync(p.join(x,'tools','works.json'))&&fs.existsSync(p.join(x,'build.cjs'))),'refuse output to formal corpus');if(x===p.dirname(x))break;}return target;}
function view({coverage,identity,out,verify}){
 A(Boolean(out)!==Boolean(verify));
 const c=checked(coverage,'jizi-coverage-audit-receipt-v1'),i=checked(identity,'jizi-source-identity-review-receipt-v1');
 A.equal(c.report.schema,'jizi-readonly-coverage-audit-v1');A.equal(i.report.schema,'jizi-source-identity-review-v1');
 A.equal(c.report.evidence.manifestSHA,i.report.evidence.manifestSHA,'sealed source mismatch');
 A.equal(c.report.totals.physicalWorks,i.report.totals.recordedWorkKeys,'work-key count mismatch');
 A.equal(c.report.totals.logicalViews,i.report.totals.declaredLogicalViews,'declared-view count mismatch');A.equal(i.report.totals.independentMuseumObjectCount,null,'this presentation only supports an unknown museum object denominator');
 const note='口径更正：旧 coverage 报告中的 physicalWorks / 实体帖 是内部采录 work-key 计数，不是独立馆藏实物去重数。此前源位、索引和保留墨迹数字不变。现有 '+i.report.totals.recordedWorkKeys+' 个采录键 / '+i.report.totals.declaredLogicalViews+' 个已声明逻辑视图，独立馆藏实物数未知。同卷题跋、同册分帖、共享数字源、不同拓摹版本均保留，详见独立身份审阅。';
 A(c.html.includes('<h1>逐帖覆盖审阅（只读）</h1>'),'unrecognized historical presentation');
 const banner='<aside style="border:2px solid #a87b30;padding:14px;margin:14px 0;background:#fff3d5"><b>版本化口径校正（展示层，原证据未改）</b><p>'+esc(note)+'</p><p><a href="'+esc(pathToFileURL(p.join(i.dir,'index.html')).href)+'">查看来源身份／版次审阅</a> · <a href="'+esc(pathToFileURL(p.join(c.dir,'index.html')).href)+'">旧版封存 HTML（原证据）</a></p></aside>';
 const html=c.html.replaceAll('实体帖','采录键').replaceAll('物理帖','采录实体键').replace('逐帖覆盖审阅（只读）','逐帖覆盖审阅（术语校正 · 只读）').replace('</h1>','</h1>'+banner);
 const n=Buffer.from(JSON.stringify({schema:'jizi-coverage-terminology-view-v1',scope:'presentation-only; source projection not reread; previous reports/receipts unchanged',note,manifestSHA:c.report.evidence.manifestSHA,historicalCoverageReportSHA:c.receipt.reportSHA,historicalCoverageHtmlSHA:c.receipt.htmlSHA,identityReportSHA:i.receipt.reportSHA,identityHtmlSHA:i.receipt.htmlSHA,correctedDisplaySHA:sha(Buffer.from(html)),independentMuseumObjectCount:null,productionWrites:0},null,2)+'\n');
 const target=guardedTarget(out??verify,[c.dir,i.dir]);
 if(verify){const dir=real(target);guardedTarget(dir,[c.dir,i.dir]);A(read(dir,'index.html').equals(Buffer.from(html)));A(read(dir,'terminology-receipt.json').equals(n));}
 else{A(!fs.existsSync(target),'refuse existing display output');fs.mkdirSync(target);fs.writeFileSync(p.join(target,'index.html'),html,{flag:'wx'});fs.writeFileSync(p.join(target,'terminology-receipt.json'),n,{flag:'wx'});}
 return {ok:true,mode:verify?'verified':'created',displaySHA:sha(Buffer.from(html)),output:target};
}
if(require.main===module){try{const args={};for(let i=2;i<process.argv.length;i+=2){const k=process.argv[i];A(['--coverage','--identity','--out','--verify'].includes(k)&&process.argv[i+1]&&!args[k.slice(2)]);args[k.slice(2)]=process.argv[i+1];}A(args.coverage&&args.identity);console.log(JSON.stringify(view(args),null,2));}catch(e){console.error(e.message);process.exitCode=2;}}
module.exports={view};
