'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
function stable(v){if(v===null||['string','boolean'].includes(typeof v))return JSON.stringify(v);if(typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(stable).join(',')+']';assert(v&&Object.getPrototypeOf(v)===Object.prototype,'plain JSON only');return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';}
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),hash=x=>sha(stable(x));
const count=x=>Number.isSafeInteger(x)&&x>=0,hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const placeholder=new Set(['·','□','?','�',' ','　']);
const repeat=new Set(['々','〃','ゝ','ゞ','ヽ','ヾ','〻']);
const sum=(a,k)=>a.reduce((s,x)=>s+x[k],0);
function auditBook(request,payload,lock,registry={}) {
  const key=request.key, strict=request.grade==='strict-native-locked';
  assert(strict||request.grade==='existing-catalogue-not-modern-locked','unsupported grade');
  assert.equal(payload.key,key);assert.equal(payload.grade,request.grade);assert.equal(payload.packSHA,request.packSHA);
  assert.equal(Boolean(payload.strict),strict);assert.equal(Boolean(payload.legacy),!strict);
  const evidenceSource=strict?payload.strict:payload.legacy;
  const b=evidenceSource.book;
  assert(Array.isArray(b.lines)&&Array.isArray(b.rows),'bad book');
  const lines=b.lines.map((l,i)=>{
    assert(Array.isArray(l)&&typeof l[5]==='string'&&l[6]===null,'text projection expected line '+i);
    assert(count(l[0])&&count(l[1]),'line source address');
    return Array.from(l[5]);
  });
  let seen=new Map(),indexedSymbols=[];
  for(const row of b.rows){
    assert(Array.isArray(row)&&row.length>=9&&typeof row[0]==='string'&&row[8]===null,'text projection expected');
    const [ch,li,ord,x,y,w,h]=row;
    assert(count(li)&&li<lines.length&&count(ord)&&ord>=1&&ord<=lines[li].length,'row outside runtime ledger');
    assert.equal(ch,lines[li][ord-1],'row character differs from indexed text');
    if(placeholder.has(ch)||repeat.has(ch)){assert(!strict,'non-independent symbol indexed as strict glyph');indexedSymbols.push({line:li,ordinal:ord,page:b.lines[li][0],column:b.lines[li][1],char:ch,kind:repeat.has(ch)?'repeat':'placeholder'});}
    assert([x,y,w,h].every(Number.isFinite)&&w>0&&h>0,'invalid row box');
    const rowid=li+'/'+ord;
    assert(!seen.has(rowid),'duplicate runtime position');seen.set(rowid,row);
  }
  const unindexed=[],repeatPositions=[],dots=[],placeholders=[];
  for(let i=0;i<lines.length;i++)for(let j=0;j<lines[i].length;j++){
    const ch=lines[i][j],id=i+'/'+(j+1);
    if(seen.has(id))continue;
    const l=b.lines[i], loc={line:i,ordinal:j+1,page:l[0],column:l[1],char:ch};
    if(ch==='·')dots.push(loc);else if(placeholder.has(ch))placeholders.push(loc);else if(repeat.has(ch))repeatPositions.push(loc);else unindexed.push(loc);
  }
  const runtime={positions:sum(lines.map(a=>({n:a.length})),'n'),indexed:b.rows.length,explicitUnindexed:unindexed.length,heldPlaceholders:dots.length,otherPlaceholders:placeholders.length,repeatLike:repeatPositions.length,indexedSymbols:indexedSymbols.length,nonSymbolIndexed:b.rows.length-indexedSymbols.length};
  assert.equal(runtime.positions,runtime.indexed+runtime.explicitUnindexed+runtime.heldPlaceholders+runtime.otherPlaceholders+runtime.repeatLike);
  const declared=registry.bodyCoverage??{};
  const sourceCounters={};
  const fields=['sourceHeldGroups','confirmedSharedGroups','repeatSigns','repeatMarks','repeatSymbols','repeatSlots','trueBlankCells'];
  for(const field of fields){
    const value=declared[field]??registry[field];
    if(count(value))sourceCounters[field]=value;
  }
  let source=null, views=[], sourceFlag='legacy_scope_unknown';
  if(strict){
    assert(lock&&lock.key===key&&lock.schema==='jizi-protected-native-outlines-v1','strict lock missing');
    const {physical,independent,withheld}=lock;
    assert([physical,independent,withheld].every(count)&&physical===independent+withheld,'source ledger count mismatch');
    assert.equal(independent,seen.size,'strict independent count mismatch');
    assert(Array.isArray(lock.entries)&&lock.entries.length===independent,'lock missing entries');
    assert(Array.isArray(evidenceSource.evidence)&&evidenceSource.evidence.length===independent,'missing source evidence');
    assert.equal(request.expectedRows,independent);
    const locks=new Map(), evidence=new Map();
    for(const e of lock.entries){assert(!locks.has(e.id));assert(seen.has(e.id),'source lock orphan');assert(hex(e.alphaSHA)&&hex(e.outlineSHA));locks.set(e.id,e);}
    for(const e of evidenceSource.evidence){assert(typeof e.id==='string'&&e.id.startsWith(key+'/'));const id=e.id.slice(key.length+1);assert(!evidence.has(e.id)&&seen.has(id)&&locks.has(id),'missing or duplicate evidence');const row=seen.get(id),k=locks.get(id);assert.equal(e.ch,row[0]);assert.equal(k.ch,row[0]);assert.deepEqual(e.box,row.slice(3,7),'source box does not match runtime');assert.equal(k.alphaSHA,e.alphaSHA);assert.equal(k.outlineSHA,e.outlineSHA);assert.equal(k.w,row[5]);assert.equal(k.h,row[6]);evidence.set(e.id,e);}
    for(const [k,v] of Object.entries({sourcePositions:physical,nativeApproved:independent,notPromoted:withheld})) if(declared[k]!==undefined)assert.equal(declared[k],v,'registry/lock '+k);
    // A strict source count is a declared source ledger, not evidence of an entire historical artifact.
    const sourceNotMapped=physical-runtime.positions;
    assert(sourceNotMapped>=0&&sourceNotMapped<=withheld,'runtime source scope exceeds recorded source ledger');
    source={scope:'recorded source-position ledger only',recordedPositions:physical,independent,retained:withheld,unmappedSourceCount:sourceNotMapped};
    sourceFlag=unindexed.length?'strict_runtime_unindexed_review':sourceNotMapped?'strict_source_mapping_review':withheld?'strict_retained_in_recorded_scope':'strict_all_independent_in_recorded_scope';
    const v=evidenceSource.viewLedger;
    if(v){
      assert.equal(v.physicalWorkKey,key);assert.equal(v.physicalWorks,1);assert.equal(v.logicalViews,v.views.length);assert(v.views.length>1);
      assert.equal(v.totalRows,independent);assert.equal(v.allPhysicalPositions,physical);assert.equal(v.held,withheld);
      const covered=new Set(),logicalIDs=new Set(),allViewKeys=new Set(),sourceHeldIDs=new Set(),acceptedSourceIDs=new Set([...evidence.values()].map(e=>e.sourcePhysicalID).filter(Boolean));
      for(const a of v.views){
        assert.equal(a.physicalWorkKey,key);assert(!allViewKeys.has(a.key),'logical view duplication');allViewKeys.add(a.key);
        assert([a.physicalPositions,a.approvedRows,a.held].every(count)&&a.physicalPositions===a.approvedRows+a.held&&a.rows.length===a.approvedRows,'view partition mismatch');
        for(const rr of a.rows){const e=evidence.get(rr.physicalId);assert(e&&!covered.has(rr.physicalId),'logical view double counts or unknown physical row');assert(typeof rr.id==='string'&&!logicalIDs.has(rr.id));logicalIDs.add(rr.id);covered.add(rr.physicalId);assert.equal(rr.sourceScript,e.sourceScript);assert.equal(rr.sourcePhysicalID,e.sourcePhysicalID);assert.equal(rr.sourceScript,a.script);if(a.contributorKey){assert.equal(rr.contributorKey,a.contributorKey);assert.equal(e.contributorKey,a.contributorKey);}}
        if(Array.isArray(a.heldPositions)){assert.equal(a.heldPositions.length,a.held,'held view positions mismatch');for(const h of a.heldPositions){const id=h.sourcePhysicalID??h.physicalId??h.id;assert(typeof id==='string'&&!sourceHeldIDs.has(id)&&!acceptedSourceIDs.has(id),'reused held source position');sourceHeldIDs.add(id);}}
        views.push({key:a.key,artist:a.artist??request.book.artist,script:a.script,recordedPositions:a.physicalPositions,independent:a.approvedRows,retained:a.held,scope:'recorded source-position ledger only'});
      }
      assert.equal(covered.size,independent);
      assert.equal(sum(views,'recordedPositions'),physical);assert.equal(sum(views,'independent'),independent);assert.equal(sum(views,'retained'),withheld);
    }else views.push({key,artist:request.book.artist,script:request.book.script,recordedPositions:physical,independent,retained:withheld,scope:'recorded source-position ledger only'});
  }else {
    sourceFlag=unindexed.length||indexedSymbols.length?'legacy_runtime_unindexed_review':'legacy_scope_unknown';
    views.push({key,artist:request.book.artist,script:request.book.script,recordedPositions:null,independent:null,catalogueRows:runtime.indexed,nonSymbolCatalogueRows:runtime.nonSymbolIndexed,retained:null,scope:'catalogue projection; source denominator unproven'});
  }
  return {key,name:request.book.name,artist:request.book.artist,script:request.book.script,grade:request.grade,status:sourceFlag,source,runtime,views,sourceCounters,unindexed,indexedSymbols,repeatPositions,otherPlaceholders:placeholders,scopeNote:strict?(registry.note??null):null};
}
module.exports={stable,sha,hash,auditBook};
