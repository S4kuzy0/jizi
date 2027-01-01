'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {sha,hash}=require('./coverage-core.cjs'),{audit,html}=require('./audit-catalogue.cjs');
function fake(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'jizi-audit-synth-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const root=path.join(base,'formal'),mirror=path.join(base,'mirror'),index=path.join(base,'index'),commits=path.join(base,'history');
 for(const d of [root,mirror,index,commits])fs.mkdirSync(d);
 const write=(p,b)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof b==='string'?b:JSON.stringify(b));return sha(fs.readFileSync(p));};
 const mainChecks=[],mirrorChecks=[];
 function formal(rel,body){const main=path.join(root,rel),twin=path.join(mirror,rel);const h=write(main,body);write(twin,body);const n=fs.statSync(main).size;mainChecks.push({file:main,bytes:n,sha:h});mirrorChecks.push({file:twin,bytes:n,sha:h});return h;}
 const hashes={'tools/works.json':formal('tools/works.json',[]),'tools/protected-outlines/index.json':formal('tools/protected-outlines/index.json',{schema:'jizi-protected-outlines-index-v1',entries:[]})};
 const req={key:'sample',grade:'existing-catalogue-not-modern-locked',book:{name:'<script>literal</script>',artist:'Invented',script:'Demo'},pack:'packs/sample.gz',packSHA:formal('packs/sample.gz','test-data')};
 const payload={key:req.key,grade:req.grade,packSHA:req.packSHA,strict:null,legacy:{book:{lines:[[1,1,0,0,100,'AB·々',null]],rows:[['A',0,1,0,0,5,5,[],null]]}}};
 const commit=path.join(commits,'commit.json'),commitSHA=write(commit,{commit:true});
 const m={hashes,requests:[req],keys:['sample'],sourceCount:1,sourceGlyphCount:1,logicalViewCount:1,commitSHA};
 const mh=hash(m),requestSHA=hash(req),payloadSHA=hash(payload),attempt='1'.repeat(24);
 write(path.join(index,'manifest.json'),m);
 write(path.join(index,'manifest-receipt.json'),{manifestSHA:mh,works:1,productionWrites:false});
 const payloadPath=path.join(index,'payloads','sample-'+attempt+'.json'),fileSHA=write(payloadPath,{schema:'jizi-sliced-work-payload-v1',manifestSHA:mh,requestSHA,payloadSHA,payload});
 write(path.join(index,'receipts','sample.json'),{schema:'jizi-index-work-accepted-v1',manifestSHA:mh,key:'sample',attempt,requestSHA,payloadSHA,fileSHA});
 const postProofSHA=write(path.join(index,'actual-target-and-source-after.json'),{identicalFormalAllStates:true,afterFormal:[{kind:'formal main',checks:mainChecks},{kind:'formal mirror',checks:mirrorChecks}]});
 write(path.join(index,'final-summary.json'),{manifestSHA:mh,postProofSHA,counts:{physicalWorks:1,logicalViews:1,rows:1,strictPhysicalWorks:0,strictRows:0,catalogueOnlyWorks:1,catalogueOnlyRows:1}});
 return {base,mirror,root,index,commit,write,payloadPath,out:path.join(base,'report')};
}
test('complete fresh CLI contract, exact reverify and HTML escaping',t=>{let f=fake(t),result=audit(f);a.equal(result.totals.legacyExplicitUnindexedPositions,1);const output=fs.readFileSync(path.join(f.out,'index.html'),'utf8');a(output.includes('&lt;script&gt;literal&lt;/script&gt;'));a(!output.includes('<script>literal</script>'));a.equal(audit({...f,out:null,verify:f.out}).reportSHA,result.reportSHA);a.throws(()=>audit(f),/already exists/);});
test('changed metadata same length rejects SHA; changed pack length rejects; output tamper rejects',t=>{let f=fake(t);audit(f);const lockIndex=path.join(f.root,'tools','works.json');f.write(lockIndex,'{}');a.throws(()=>audit({...f,out:null,verify:f.out}),/hash mismatch/);f.write(lockIndex,'[]');const pack=path.join(f.root,'packs','sample.gz');f.write(pack,'test-data-extra');a.throws(()=>audit({...f,out:null,verify:f.out}),/length changed/);f.write(pack,'test-data');f.write(path.join(f.out,'report.json'),'{}');a.throws(()=>audit({...f,out:null,verify:f.out}),/report or evidence changed/);});
test('source projection mutation or proof mutation rejects; no formal or mirror output allowed',t=>{let f=fake(t);a.throws(()=>audit({...f,out:path.join(f.root,'bad')}),/independent/);a.throws(()=>audit({...f,out:path.join(f.mirror,'bad')}),/independent/);a(!fs.existsSync(path.join(f.root,'bad')));a(!fs.existsSync(path.join(f.mirror,'bad')));let b=fs.readFileSync(f.payloadPath);fs.appendFileSync(f.payloadPath,' ');a.throws(()=>audit(f));fs.writeFileSync(f.payloadPath,b);fs.appendFileSync(path.join(f.index,'actual-target-and-source-after.json'),' ');a.throws(()=>audit(f));});
test('same-size compressed changes deliberately not asserted verified and report declares limitation',t=>{let f=fake(t);audit(f);f.write(path.join(f.root,'packs','sample.gz'),'same-size');let r=audit({...f,out:null,verify:f.out});a.equal(r.evidence.previousHashPlusCurrentSizeChecks,1);a.match(JSON.parse(fs.readFileSync(path.join(f.out,'report.json'))).scope,/same-size changes cannot be ruled out/);});
