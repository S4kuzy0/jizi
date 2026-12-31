'use strict';
// Portable logical-view adapter of the isolated 216 strict planner.
// This consumes an ALREADY resolved and independently verified native source pool.
// It does not read images, confer approval, infer provenance or rebuild an index.
const fs=require('node:fs'), path=require('node:path'), A=require('node:assert/strict');
const {plan}=require('./planner-candidate-dp.cjs');
const H=/^[a-f0-9]{64}$/i;
const need=(v,m)=>{if(!v)throw Error(m)};
const real=b=>b&&b.real===true&&b.nativeOriginal===true&&b.isolated!==true;
const eligibleRow=q=>q&&q.real===true&&q.approved===true&&q.complete===true&&q.unresolved!==true&&q.restored!==true;
function planViews(input,user={}){
 need(input&&Array.isArray(input.books)&&Array.isArray(input.columns),'expected resolved books and slot columns');
 need(input.columns.flat().length>0&&input.columns.flat().length<=240,'1..240 slots');
 const opt={};for(const k of ['script','artist','book','strict','peer','physicalScope','contributorKey','budget'])if(user[k]!==undefined)opt[k]=user[k];
 for(const k of ['strict','peer'])need(opt[k]===undefined||typeof opt[k]==='boolean','boolean '+k);
 need(!(opt.strict&&opt.peer),'strict cannot request broad peer');
 const byKey=new Map(),byPhysical=new Map(),ids=new Map(),physicalIds=new Map();
 for(const b of input.books){
  need(b&&typeof b.key==='string'&&b.key&&!byKey.has(b.key)&&typeof b.script==='string'&&typeof b.artist==='string','invalid or duplicate book');
  if(!real(b)){byKey.set(b.key,null);continue}
  need(H.test(b.sourceSHA)&&H.test(b.lockSHA)&&H.test(b.fixtureSHA),'native lock hash fields required');
  const p=b.physicalWorkKey??b.key,hand=b.contributorKey??null,artist=b.sourceArtist??b.artist;
  need(typeof p==='string'&&p&&typeof artist==='string'&&artist,'valid physical/artist key');
  if(p!==b.key)need(b.physicalView===true,'logical view must declare physicalView');
  if(hand!==null)need(b.physicalView===true&&typeof hand==='string'&&hand&&typeof b.sourceArtist==='string'&&b.sourceArtist&&typeof b.contributorRole==='string'&&b.contributorRole,'explicit contributor identity/role');
  const v={...b,physicalWorkKey:p,contributorKey:hand,sourceArtist:artist};
  byKey.set(b.key,v);
  if(!byPhysical.has(p))byPhysical.set(p,[]);
  byPhysical.get(p).push(v);
 }
 for(const [p,vs] of byPhysical){
  const slots=new Set();
  for(const v of vs){const key=JSON.stringify([v.script,v.contributorKey]);need(!slots.has(key),'duplicate physical/script/contributor view');slots.add(key)}
  if(vs.length>1)need(vs.every(v=>v.physicalView===true&&v.key!==p),'physical mixed views must be explicit');
 }
 for(const t of input.columns.flat()){
  need(t&&typeof t.ch==='string'&&Array.isArray(t.pool),'resolved slot required');
  for(const q of t.pool){
   if(!eligibleRow(q)||!byKey.get(q.work))continue;
   const b=byKey.get(q.work),p=b.physicalWorkKey;
   if(b.physicalView===true){
    need(q.physicalWorkKey===p&&typeof q.physicalRowID==='string'&&q.physicalRowID&&q.sourceScript===b.script&&q.sourceArtist===b.sourceArtist&&(q.contributorKey??null)===b.contributorKey,'view evidence identity mismatch');
    if(b.contributorKey!==null)need(q.contributorRole===b.contributorRole,'contributor attribution mismatch');
   }else need((q.physicalWorkKey??p)===p&&(q.sourceScript??b.script)===b.script&&(q.sourceArtist??b.sourceArtist)===b.sourceArtist&&(q.contributorKey??null)===null,'ordinary row identity mismatch');
   const row=q.physicalRowID??q.id;
   need(typeof row==='string'&&row,'physical row must be identified');
   const k=JSON.stringify([p,row]),v=JSON.stringify([q.work,q.id]);
   need(!physicalIds.has(k)||physicalIds.get(k)===v,'one physical row cannot belong to two logical glyph IDs');physicalIds.set(k,v);
   const identity=JSON.stringify([p,row,b.script,b.sourceArtist,b.contributorKey,q.sourcePhysicalID??null,q.contributorRole??null]);
   need(!ids.has(q.id)||ids.get(q.id)===identity,'contradictory repeated source identity');ids.set(q.id,identity);
  }
 }
 const sameArtist=(b,a)=>!a||b.artist===a||b.sourceArtist===a;
 if(opt.book){
  if(!byKey.get(opt.book)&&byPhysical.has(opt.book)){
   const match=byPhysical.get(opt.book).filter(v=>(!opt.script||opt.script===v.script)&&sameArtist(v,opt.artist)&&(!opt.contributorKey||v.contributorKey===opt.contributorKey));
   need(match.length===1,'physical pin requires explicit unambiguous script / contributor');
   opt.book=match[0].key;
  }
  const v=byKey.get(opt.book);need(v,'pinned original unknown/unverified');
  need(!opt.script||opt.script===v.script,'pin conflicts with script');opt.script=v.script;
  need(sameArtist(v,opt.artist),'pin conflicts with artist');
  need(!opt.contributorKey||opt.contributorKey===v.contributorKey,'pin conflicts with contributor');
  if(v.contributorKey!==null||opt.artist)opt.artist=v.artist;
  need(!opt.physicalScope||opt.physicalScope===v.physicalWorkKey,'pin conflicts with physical scope');
 }else{
  need(!opt.strict,'strict requires pin');need(!opt.contributorKey,'contributor requires pin');
  if(opt.artist){const canonical=[...new Set([...byKey.values()].filter(b=>b&&sameArtist(b,opt.artist)).map(b=>b.artist))];need(canonical.length===1,'unknown or ambiguous artist');opt.artist=canonical[0]}
 }
 if(opt.physicalScope)need(byPhysical.has(opt.physicalScope),'unknown physical scope');
 let allowed=[...byKey.values()].filter(b=>b&&(!opt.script||b.script===opt.script)&&(!opt.artist||b.artist===opt.artist)&&(!opt.physicalScope||b.physicalWorkKey===opt.physicalScope)&&(!opt.strict||b.key===opt.book));
 // Separate same-script authors of one physical object by default. No cross-hand borrowing.
 // The broad peer option is explicit and does not alter the minimum-logical objective.
 let sets=[new Set(allowed.map(b=>b.key))];
 if(!opt.peer){
  const groups=new Map();
  for(const b of allowed)if(b.contributorKey!==null){
   if(!groups.has(b.physicalWorkKey))groups.set(b.physicalWorkKey,new Map());
   const hands=groups.get(b.physicalWorkKey);if(!hands.has(b.contributorKey))hands.set(b.contributorKey,[]);
   hands.get(b.contributorKey).push(b.key);
  }
  for(const [p,hands] of groups)if(hands.size>1){
   const all=new Set([...hands.values()].flat()),next=[];
   for(const a of sets)for(const ks of hands.values()){
    if(opt.book&&all.has(opt.book)&&!ks.includes(opt.book))continue;
    next.push(new Set([...a].filter(k=>!all.has(k)||ks.includes(k))));
    need(next.length<=128,'contributor branch budget exceeded; choose author/physical work');
   }
   need(next.length>0,'no valid contributor branch');sets=next;
  }
 }
 const results=sets.map(set=>plan({books:allowed.filter(b=>set.has(b.key)),columns:input.columns.map(col=>col.map(t=>({ch:t.ch,pool:t.pool.filter(q=>set.has(q.work))})))},opt));
 results.sort((a,b)=>b.coverage.filled-a.coverage.filled||a.sourceCount-b.sourceCount||b.selectionProof.adjacentPairs-a.selectionProof.adjacentPairs||b.selectionProof.sameSourcePairs-a.selectionProof.sameSourcePairs||JSON.stringify(a.sources).localeCompare(JSON.stringify(b.sources),'en'));
 const result=results[0],used=result.slots.filter(s=>s.source).map(s=>byKey.get(s.source.work)),physical=[...new Set(used.map(b=>b.physicalWorkKey))].sort(),logical=[...new Set(used.map(b=>b.key))].sort();
 A.equal(logical.length,result.sourceCount);
 if(!opt.peer)for(const k of physical)need(new Set(used.filter(b=>b.physicalWorkKey===k).map(b=>b.contributorKey).filter(x=>x!==null)).size<=1,'default cross-hand result');
 const proven=results.every(x=>x.coverage.filled<result.coverage.filled||x.minimumProved);
 return {schema:'jizi-source-view-research-plan-v1',evidenceScope:'caller-supplied already-resolved independently verified native-lock pools; this adapter does not prove authenticity or approve inputs',productionWrites:false,coverage:result.coverage,script:result.scope.script,options:opt,logicalSourceCount:logical.length,physicalSourceCount:physical.length,logicalSourceKeys:logical,physicalSourceKeys:physical,minimumLogicalSourcesProved:proven,minimumPhysicalSourcesNotClaimedWhenDifferent:physical.length!==logical.length,noPeer:!opt.peer,branches:sets.length,evidence:result};
}
function safeOutput(p){
 const absolute=path.resolve(p),parent=fs.realpathSync(path.dirname(absolute)),target=path.join(parent,path.basename(absolute));
 for(let x=parent;;x=path.dirname(x)){
  if(fs.existsSync(path.join(x,'tools','works.json'))&&fs.existsSync(path.join(x,'build.cjs'))&&(fs.existsSync(path.join(x,'page.html.in'))||fs.existsSync(path.join(x,'src','page.html.in'))))throw Error('output must be outside production checkout');
  if(x===path.dirname(x))break;
 }
 return target;
}
if(require.main===module){
 try{
  const [input,output]=process.argv.slice(2);
  need(input&&output&&process.argv.length===4,'usage: node source_plan_cli.cjs INPUT.json NEW_OUTPUT.json');
  const d=JSON.parse(fs.readFileSync(input,'utf8')),r=planViews(d,d.options||{});
  fs.writeFileSync(safeOutput(output),JSON.stringify(r,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({coverage:r.coverage,logicalSourceCount:r.logicalSourceCount,physicalSourceCount:r.physicalSourceCount,minimumLogicalSourcesProved:r.minimumLogicalSourcesProved,productionWrites:false}));
 }catch(e){console.error('Planner refused:',e.message);process.exitCode=2}
}
module.exports={planViews};
