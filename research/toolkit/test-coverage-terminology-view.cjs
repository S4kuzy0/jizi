'use strict';
const A=require('node:assert/strict'),t=require('node:test'),fs=require('node:fs'),p=require('node:path'),os=require('node:os'),{sha}=require('./coverage-core.cjs'),{view}=require('./coverage-terminology-view.cjs');
function setup(ctx){
 const tmp=fs.realpathSync(os.tmpdir()),base=fs.mkdtempSync(p.join(tmp,'jizi-display-fictional-'));ctx.after(()=>{const resolved=fs.realpathSync(base),rel=p.relative(tmp,resolved);A(rel.startsWith('jizi-display-fictional-')&&!rel.includes(p.sep));fs.rmSync(base,{recursive:true,force:true});});
 const coverage=p.join(base,'coverage'),identity=p.join(base,'identity'),out=p.join(base,'display');fs.mkdirSync(coverage);fs.mkdirSync(identity);
 const manifestSHA='f'.repeat(64),c={schema:'jizi-readonly-coverage-audit-v1',evidence:{manifestSHA},totals:{physicalWorks:2,logicalViews:3}},i={schema:'jizi-source-identity-review-v1',evidence:{manifestSHA},totals:{recordedWorkKeys:2,declaredLogicalViews:3,independentMuseumObjectCount:null}};
 const h='<html><h1>逐帖覆盖审阅（只读）</h1><p>2 实体帖</p></html>',ih='<html>Identity synthetic</html>';
 function write(d,r,h,schema){let b=JSON.stringify(r);fs.writeFileSync(p.join(d,'report.json'),b);fs.writeFileSync(p.join(d,'index.html'),h);fs.writeFileSync(p.join(d,'receipt.json'),JSON.stringify({schema,reportSHA:sha(b),htmlSHA:sha(h)}));}
 write(coverage,c,h,'jizi-coverage-audit-receipt-v1');write(identity,i,ih,'jizi-source-identity-review-receipt-v1');
 return {coverage,identity,out,c,i,h,ih,write,base};
}
t('display relabel is versioned, source bytes untouched, includes unknown unique physical museum objects',ctx=>{let f=setup(ctx),r=view(f);A(r.ok);const h=fs.readFileSync(p.join(f.out,'index.html'),'utf8');A(h.includes('2 个采录键'));A(h.includes('独立馆藏实物数未知'));A(h.includes('旧版封存 HTML'));A.equal(fs.readFileSync(p.join(f.coverage,'index.html'),'utf8'),f.h);A.equal(view({...f,out:null,verify:f.out}).displaySHA,r.displaySHA);A.throws(()=>view(f),/existing/);});
t('mismatching historical receipt, stale source manifest and output inside evidence are rejected',ctx=>{let f=setup(ctx);A.throws(()=>view({...f,out:p.join(f.coverage,'write')}),/sealed evidence/);f.i.evidence.manifestSHA='e'.repeat(64);f.write(f.identity,f.i,f.ih,'jizi-source-identity-review-receipt-v1');A.throws(()=>view(f),/sealed source mismatch/);f.i.evidence.manifestSHA='f'.repeat(64);f.write(f.identity,f.i,f.ih,'jizi-source-identity-review-receipt-v1');fs.appendFileSync(p.join(f.coverage,'index.html'),'tamper');A.throws(()=>view(f));});
