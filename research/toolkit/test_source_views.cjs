'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),{planViews}=require('./source_plan_cli.cjs');
const sha='a'.repeat(64),book=(key,script,artist,physical=key,hand=null)=>({key,name:key,script,artist,real:true,nativeOriginal:true,sourceSHA:sha,lockSHA:sha,fixtureSHA:sha,physicalWorkKey:physical,physicalView:physical!==key,sourceArtist:artist,contributorKey:hand,contributorRole:hand?'historical-part':null});
const glyph=(b,order,form,physicalRow)=>({work:b.key,id:b.key+'/0/'+order,form,line:0,order,box:[0,order*8,8,8],sourceSHA:sha,lockSHA:sha,fixtureSHA:sha,alphaSHA:sha,outlineSHA:sha,approved:true,complete:true,real:true,physicalWorkKey:b.physicalWorkKey,physicalRowID:physicalRow,sourceScript:b.script,sourceArtist:b.artist,contributorKey:b.contributorKey,contributorRole:b.contributorRole});
const slot=(ch,...pool)=>({ch,pool});
const a=book('alpha','行','A','scroll','original'),b=book('beta','行','B','scroll','addition');
const inputs={books:[a,b],columns:[[slot('甲',glyph(a,1,'甲','native-1')),slot('乙',glyph(b,1,'乙','native-2'))]]};
const d=planViews(inputs);A.equal(d.coverage.filled,1);A.equal(d.logicalSourceCount,1);A.equal(d.physicalSourceCount,1);A.equal(d.noPeer,true);
const p=planViews(inputs,{peer:true});A.equal(p.coverage.filled,2);A.equal(p.logicalSourceCount,2);A.equal(p.physicalSourceCount,1);A.equal(p.minimumPhysicalSourcesNotClaimedWhenDifferent,true);
A.throws(()=>planViews(inputs,{book:'scroll',script:'行',strict:true}),/unambiguous/);
const t=planViews(inputs,{book:'scroll',artist:'A',script:'行',strict:true});A.equal(t.coverage.filled,1);A.equal(t.evidence.slots[1].status,'missing');
A.throws(()=>planViews(inputs,{book:'alpha',strict:true,peer:true}),/broad peer/);
const duplicate=structuredClone(inputs);duplicate.columns[0][1].pool[0].physicalRowID='native-1';A.throws(()=>planViews(duplicate),/physical row/);
const wrong=structuredClone(inputs);wrong.columns[0][1].pool[0].sourceArtist='A';A.throws(()=>planViews(wrong),/view evidence/);
const wrongRole=structuredClone(inputs);wrongRole.columns[0][1].pool[0].contributorRole='different';A.throws(()=>planViews(wrongRole),/attribution/);
const x=book('regular','楷','X','twostyles'),y=book('cursive','草','X','twostyles');
const mixed={books:[x,y],columns:[[slot('甲',glyph(x,1,'甲','r1')),slot('乙',glyph(y,1,'乙','c1'))]]};
A.equal(planViews(mixed,{book:'twostyles',script:'楷',strict:true}).coverage.filled,1);
A.throws(()=>planViews(mixed,{book:'twostyles',strict:true}),/unambiguous/);
A.equal(planViews(mixed,{peer:true}).coverage.filled,1,'peer cannot mix script');
const ctl=book('plain','行','P'),simple={books:[ctl],columns:[[slot('甲',glyph(ctl,1,'甲','plain/0/1')),slot('乙',glyph(ctl,2,'乙','plain/0/2'))]]};
const r=planViews(simple);A.equal(r.coverage.filled,2);A.equal(r.logicalSourceCount,1);A.equal(r.physicalSourceCount,1);A.equal(r.evidence.selectionProof.adjacentPairs,1);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'jizi-research-views-')),infile=path.join(tmp,'synthetic.json'),outfile=path.join(tmp,'result.json');
try{
 fs.writeFileSync(infile,JSON.stringify({...inputs,options:{peer:true}}));const cmd=['source_plan_cli.cjs',infile,outfile];const cli=cp.spawnSync(process.execPath,cmd,{cwd:__dirname,encoding:'utf8'});A.equal(cli.status,0,cli.stderr);A.equal(JSON.parse(fs.readFileSync(outfile)).physicalSourceCount,1);
 const again=cp.spawnSync(process.execPath,cmd,{cwd:__dirname,encoding:'utf8'});A.equal(again.status,2,'no overwrite');
 for(const layout of ['local','remote']){
  const dir=path.join(tmp,'simulated-'+layout);fs.mkdirSync(path.join(dir,'tools'),{recursive:true});
  fs.writeFileSync(path.join(dir,'tools','works.json'),'{}');fs.writeFileSync(path.join(dir,'build.cjs'),'synthetic');
  if(layout==='remote')fs.mkdirSync(path.join(dir,'src'));
  fs.writeFileSync(path.join(dir,...(layout==='remote'?['src','page.html.in']:['page.html.in'])),'synthetic');
  const target=path.join(dir,'should-not-create.json'),rejected=cp.spawnSync(process.execPath,['source_plan_cli.cjs',infile,target],{cwd:__dirname,encoding:'utf8'});
  A.equal(rejected.status,2,'no writing into formal '+layout);A.equal(fs.existsSync(target),false);
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
console.log('Contributor/mixed views, no cross-hand/strict peer, exact row, ordinary legacy, CLI and no-overwrite PASS');
