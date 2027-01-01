'use strict';
const assert=require('node:assert/strict');
const H=/^[0-9a-f]{64}$/;
const declared=v=>v!==null&&v!==undefined&&v!=='';
function authorityRoute(s){
  try{
    const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return null;
    const h=u.hostname.toLowerCase(),p=u.pathname;let m,authority,id,kind='portal-record';
    if(h==='digitalarchive.npm.gov.tw'){
      m=p.match(/^\/Collection\/Detail\/(\d+)\/?$/i); if(m)id=m[1];else if(/^\/opendata\/Pub\/Detail\/?$/i.test(p))id=u.searchParams.get('id');
      authority='NPM';if(!/^\d+$/.test(id??''))return null;
    }else if(h==='www.dpm.org.cn'&&(m=p.match(/^\/collection\/handwriting\/(\d+)\.html$/i))){authority='DPM';id=m[1];}
    else if(h==='clevelandart.org'&&(m=p.match(/^\/art\/([0-9.]+)\/?$/))){authority='CMA';id=m[1];kind='accession-route';}
    else if(h==='www.metmuseum.org'&&(m=p.match(/^\/art\/collection\/search\/(\d+)\/?$/))){authority='MET';id=m[1];}
    else if(h==='da.dl.itc.u-tokyo.ac.jp'&&(m=p.match(/^\/portal\/assets\/([0-9a-f-]{36})\/?$/i))){authority='UTokyo';id=m[1].toLowerCase();kind='digital-asset-route';}
    else if(h==='colbase.nich.go.jp'&&(m=p.match(/^\/collection_items\/([a-z0-9_-]+)\/([A-Za-z0-9_-]+)\/?$/i))){authority='ColBase';id=m[1].toLowerCase()+'/'+m[2];kind='institution-accession-route';}
    else if(h==='lnmuseum.com.cn'&&/^#\/collect\/detail\?/.test(u.hash)){authority='LNM';id=new URLSearchParams(u.hash.split('?')[1]).get('id');if(!/^[A-Za-z0-9]+$/.test(id??''))return null;}
    else if(h==='www.shanghaimuseum.net'&&(m=p.match(/^\/mu\/frontend\/pg\/article\/id\/([A-Za-z0-9]+)\/?$/i))){authority='SHM';id=m[1];}
    else if(h==='artmuseum.princeton.edu'&&(m=p.match(/^\/art\/collections\/objects\/(\d+)\/?$/i))){authority='PUAM';id=m[1];}
    else return null;
    return {authority,id,kind,key:authority+':'+id}; // Syntax recognition, not a new verification with the institution.
  }catch{return null;}
}
function recordChecks(q,g,route){
  const conflicts=[];
  for(const f of ['name','artist','script'])if(q.book[f]!==q.meta[f]||declared(g[f])&&q.book[f]!==g[f])conflicts.push({type:'catalogue_field_conflict',field:f,book:q.book[f],metadata:q.meta[f],registry:g[f]??null});
  if(!route)return conflicts;
  const {authority,id}=route;
  const check=(field,parse)=>{if(declared(g[field])){const v=parse(String(g[field]));if(v!==null&&v!==id)conflicts.push({type:'declared_identifier_route_conflict',field,declared:String(g[field]),routeID:id});}};
  if(['NPM','DPM','LNM','SHM'].includes(authority))check('record',v=>v);
  if(authority==='CMA')check('record',v=>v.replace(/^CMA-/i,''));
  if(authority==='MET')check('record',v=>v.replace(/^MET-/i,''));
  if(['SHM','PUAM'].includes(authority))check('museumRecordId',v=>v);
  for(const f of ['url','catalogURL','catalogUrl','catalogueURL','canonicalCatalogURL','originalCatalogURL']){
    const r=authorityRoute(g[f]);if(r&&r.authority===authority&&r.id!==id)conflicts.push({type:'same_authority_alias_needs_review',field:f,declared:r.id,routeID:id});
  }

  return conflicts;
}
const lettergrams=s=>Array.from(s).filter(c=>/\p{Letter}/u.test(c)&&!['々','〻','ゝ','ゞ','ヽ','ヾ'].includes(c));
function grams(chars,k=6){const out=new Set();for(let i=0;i+k<=chars.length;i++)out.add(chars.slice(i,i+k).join(''));return out;}
function xyxy(b){return Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>b[0]&&b[3]>b[1];}
function overlapXYXY(a,b){if(!xyxy(a)||!xyxy(b))return null;return Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));}
function compareBoxes(a,b){const [x,y,w,h]=a,[X,Y,W,H]=b;if(![x,y,w,h,X,Y,W,H].every(Number.isFinite)||Math.min(w,h,W,H)<=0)return null;const i=overlapXYXY([x,y,x+w,y+h],[X,Y,X+W,Y+H]);return {iou:i/(w*h+W*H-i),smallerCoverage:i/Math.min(w*h,W*H)};}
function viewEvidence(q,p){
  const v=p.strict?.viewLedger;
  if(!v)return {logicalViews:[{key:q.key,artist:q.book.artist,script:q.book.script,role:null,explicitView:false}],conflicts:[]};
  const conflicts=[],views=[],seen=new Set(),ev=new Map(),rows=p.strict.book.rows;
  function conflict(type,field){conflicts.push({type,field});}
  if(v.physicalWorkKey!==q.key||v.physicalWorks!==1||v.logicalViews!==v.views.length)conflict('mixed_work_ledger_mismatch','physicalWorkKey');
  for(const e of p.strict.evidence??[]){if(ev.has(e.id))conflict('duplicate_physical_evidence_id',e.id);ev.set(e.id,e);}
  for(const a of v.views){
    const scope=a.contributorKey??null,role=a.contributorRole??null;
    if(a.physicalWorkKey!==q.key)conflict('logical_view_physical_scope_mismatch',a.key);
    if(scope&&!role)conflict('missing_declared_contributor_role',a.key);
    views.push({key:a.key,artist:a.artist??q.book.artist,sourceArtist:a.sourceArtist??null,script:a.script,role,contributorKey:scope,explicitView:true,logicalRowCount:a.rows.length});
    for(const rr of a.rows){const e=ev.get(rr.physicalId);if(!e||seen.has(rr.physicalId)){conflict('duplicate_or_unmatched_logical_physical_row',rr.physicalId);continue;}seen.add(rr.physicalId);
      if(rr.sourceScript!==a.script||e.sourceScript!==a.script||e.sourcePhysicalID!==rr.sourcePhysicalID)conflict('script_or_source_position_binding_conflict',rr.physicalId);
      if(scope&&(rr.contributorKey!==scope||e.contributorKey!==scope||rr.contributorRole!==role||e.contributorRole!==role||rr.sourceArtist!==a.sourceArtist||e.sourceArtist!==a.sourceArtist))conflict('contributor_binding_conflict',rr.physicalId);
      const loc=rr.physicalId.slice(q.key.length+1).split('/'),line=p.strict.book.lines[Number(loc[0])]?.[7];
      if(line?.physicalWorkKey&&line.physicalWorkKey!==q.key||line?.sourceScript&&line.sourceScript!==a.script||scope&&line?.contributorKey&&line.contributorKey!==scope||scope&&line?.sourceArtist&&line.sourceArtist!==a.sourceArtist)conflict('source_line_view_binding_conflict',rr.physicalId);
    }
  }
  if(seen.size!==rows.length||ev.size!==rows.length)conflict('logical_view_scope_incomplete','rows');
  return {logicalViews:views,conflicts};
}
function prepareEntry(q,g,p){
  assert(q.key===p.key&&q.grade===p.grade&&q.packSHA===p.packSHA,'projection request mismatch');
  g=g??{};const b=(p.strict??p.legacy)?.book;assert(Array.isArray(b.lines)&&Array.isArray(b.rows),'missing text book');
  const route=authorityRoute(q.meta.sourceURL),sourceHash=H.test(q.meta.sourceSHA??'')?q.meta.sourceSHA:null;
  const registryHash=H.test(g.sha256??'')?g.sha256:null,strict=q.grade==='strict-native-locked';
  const conflicts=recordChecks(q,g,route);
  if(sourceHash&&registryHash&&sourceHash!==registryHash)conflicts.push({type:'registry_source_asset_hash_conflict'});
  const ve=viewEvidence(q,p);conflicts.push(...ve.conflicts);
  const roleCues=[];
  if(/题跋|題跋|题.+(?:诗|詩|額|额|款)|題.+(?:詩|額|款)|跋[（(]|^跋|帖跋|文稿记|文稿記/.test(q.book.name))roleCues.push('title-contribution-or-colophon-cue');
  if(q.book.name.startsWith('临')||q.book.name.startsWith('臨')||q.book.name.startsWith('摹'))roleCues.push('title-copy-imitation-cue');
  if(/^[传傳]/.test(q.book.artist))roleCues.push('declared-attributed-artist-cue');
  const reproductionCues=[];
  if(g.rubbing===true)reproductionCues.push('structured-rubbing');
  if(/摹|拓本|墨拓|双钩|雙鉤|宋拓|明拓/.test(q.book.name))reproductionCues.push('title-edition-cue');
  if(roleCues.includes('title-copy-imitation-cue'))reproductionCues.push('title-copy-imitation-cue');
  if(typeof g.edition==='string')reproductionCues.push('edition-declared');
  const registeredPages=new Map();
  for(const page of g.pages??[]){if(Number.isSafeInteger(page.page)&&Array.isArray(page.size)&&page.size.length===2&&page.size.every(Number.isFinite))registeredPages.set(page.page,page.size);}
  const pages=new Map();
  for(let i=0;i<b.lines.length;i++){const l=b.lines[i];assert(Array.isArray(l)&&typeof l[5]==='string'&&l[6]===null,'text projection expected');let a=pages.get(l[0]);if(!a){a={page:l[0],size:registeredPages.get(l[0])??null,lineNumbers:new Set(),sourcePageDeclarations:new Set(),rowBounds:null,rows:[]};pages.set(l[0],a);}a.lineNumbers.add(l[1]);if(Number.isSafeInteger(l[7]?.sourcePage))a.sourcePageDeclarations.add(l[7].sourcePage);}
  for(const row of b.rows){assert(Array.isArray(row)&&row[8]===null&&b.lines[row[1]],'invalid projected row');const a=pages.get(b.lines[row[1]][0]),box=row.slice(3,7);if(!box.every(Number.isFinite)||box.length!==4||box[2]<=0||box[3]<=0){conflicts.push({type:'unusable_geometry_for_identity',line:row[1],ordinal:row[2]});continue;}a.rows.push({char:row[0],line:row[1],ordinal:row[2],box});let [x,y,w,h]=box,bb=[x,y,x+w,y+h];a.rowBounds=a.rowBounds?[Math.min(bb[0],a.rowBounds[0]),Math.min(bb[1],a.rowBounds[1]),Math.max(bb[2],a.rowBounds[2]),Math.max(bb[3],a.rowBounds[3])]:bb;}
  const txt=lettergrams(b.lines.map(l=>l[5]).join(''));
  return {work:{key:q.key,name:q.book.name,artist:q.book.artist,script:q.book.script,grade:q.grade,nativeSourceLocked:strict,sourceURL:q.meta.sourceURL,authorityRoute:route,sourceAssetSHA:sourceHash,registered:q.meta.registered===true,provider:g.provider??null,record:g.record??null,workNumber:g.workNumber??null,inventory:g.inventory??null,accession:g.accession??g.objectNumber??null,museumRecordId:g.museumRecordId??null,album:g.album??q.book.album??null,leaf:g.leaf??null,edition:g.edition??null,material:g.material??null,rubbing:typeof g.rubbing==='boolean'?g.rubbing:null,roleCues,reproductionCues,metadataIdentityEvidence:declared(g.sourceIdentityEvidence),filename:g.filename??null,upstreamContainerSHA:H.test(g.upstreamPDFSHA256??'')?g.upstreamPDFSHA256:null,declaredSameImageDifferentWorks:g.sameImageTwoDifferentWorks===true,declaredSharedSourceFrame:g.sharedSourceFrame??null,declaredPaperBox:xyxy(g.nativeOriginalPaperBoxXYXY)?g.nativeOriginalPaperBoxXYXY:null,logicalViews:ve.logicalViews,note:g.note??null,conflicts,projectionPages:[...pages.values()].map(a=>({page:a.page,size:a.size,lineNumbers:[...a.lineNumbers],sourcePageDeclarations:[...a.sourcePageDeclarations],rowBounds:a.rowBounds,indexedRows:a.rows.length})),projectionTextLength:txt.length},pages,grams:grams(txt),textLength:txt.length};
}
function grouped(entries,get){
  const map=new Map();for(const a of entries){const k=get(a.work);if(k===null||k===undefined||k==='')continue;if(!map.has(k))map.set(k,[]);map.get(k).push(a);}
  return [...map].filter(([,v])=>v.length>1).map(([key,members])=>({key,members:members.map(x=>x.work.key).sort()})).sort((a,b)=>a.key.localeCompare(b.key));
}
function identityAudit(entries){
  assert(new Set(entries.map(x=>x.work.key)).size===entries.length,'duplicate work key');
  const authorityGroups=grouped(entries,w=>w.authorityRoute?.key??null);
  const assetGroups=grouped(entries,w=>w.sourceAssetSHA),containerGroups=grouped(entries,w=>w.upstreamContainerSHA),albumGroups=grouped(entries,w=>w.album&&w.authorityRoute?w.authorityRoute.authority+':'+w.album:null);
  const byKey=new Map(entries.map(x=>[x.work.key,x])),geometry={assetPairs:0,sharedRuntimePagePairs:0,comparableLegacyPdfSameSizePagePairs:0,boxPairs:0,exactBoxPairs:0,nearOverlapPairs:0,geometryReviewPairs:[],notComparable:[],declaredSeparatePaperPairs:[]};
  for(const g of assetGroups){const a=g.members.map(k=>byKey.get(k));for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
    const A=a[i],B=a[j],X=A.work,Y=B.work,ref={a:X.key,b:Y.key};
    geometry.assetPairs++;
    const pg=[...A.pages.keys()].filter(k=>B.pages.has(k));if(pg.length)geometry.sharedRuntimePagePairs++;
    if(X.declaredSameImageDifferentWorks&&Y.declaredSameImageDifferentWorks&&X.declaredSharedSourceFrame&&X.declaredSharedSourceFrame===Y.declaredSharedSourceFrame&&X.authorityRoute&&Y.authorityRoute&&X.authorityRoute.key!==Y.authorityRoute.key&&overlapXYXY(X.declaredPaperBox,Y.declaredPaperBox)===0){
      geometry.declaredSeparatePaperPairs.push({...ref,frame:X.declaredSharedSourceFrame,paperBoxes:[X.declaredPaperBox,Y.declaredPaperBox],basis:'explicit distinct record and disjoint declared native paper regions; metadata only'});continue;
    }
    if(!pg.length)continue;
    if(X.nativeSourceLocked||Y.nativeSourceLocked||!X.filename||X.filename!==Y.filename||!/\.pdf$/i.test(X.filename)){geometry.notComparable.push({...ref,reason:'shared runtime page number does not bind a common PDF coordinate frame'});continue;}
    const compatible=pg.filter(k=>A.pages.get(k).size&&JSON.stringify(A.pages.get(k).size)===JSON.stringify(B.pages.get(k).size));
    if(!compatible.length){geometry.notComparable.push({...ref,reason:'same PDF hash but page dimensions unknown or different'});continue;}
    geometry.comparableLegacyPdfSameSizePagePairs++;
    const findings=[];
    for(const page of compatible)for(const ra of A.pages.get(page).rows)for(const rb of B.pages.get(page).rows){
      geometry.boxPairs++;const m=compareBoxes(ra.box,rb.box);if(!m)continue;
      const exact=m.iou===1,near=!exact&&m.iou>=.7&&m.smallerCoverage>=.9;
      if(exact)geometry.exactBoxPairs++;if(near)geometry.nearOverlapPairs++;
      if(exact||near)findings.push({page,kind:exact?'exact_box':'near_overlap',a:ra,b:rb,iou:m.iou,smallerCoverage:m.smallerCoverage});
    }
    if(findings.length)geometry.geometryReviewPairs.push({...ref,findings});
  }}
  const similarText=[];
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){const A=entries[i],B=entries[j],a=A.work,b=B.work;
    if(!a.authorityRoute||!b.authorityRoute||a.authorityRoute.key===b.authorityRoute.key||a.sourceAssetSHA&&a.sourceAssetSHA===b.sourceAssetSHA||Math.min(A.textLength,B.textLength)<35)continue;
    let common=0;for(const s of A.grams)if(B.grams.has(s))common++;
    if(!A.grams.size||!B.grams.size)continue;const containment=common/Math.min(A.grams.size,B.grams.size),jaccard=common/(A.grams.size+B.grams.size-common);
    if(common>=25&&containment>=.75)similarText.push({a:a.key,b:b.key,aTextLength:A.textLength,bTextLength:B.textLength,common6grams:common,containment,jaccard,meaning:'common text only; distinct catalogue routes, retain separately'});
  }
  similarText.sort((a,b)=>b.containment-a.containment||a.a.localeCompare(b.a));
  const works=entries.map(x=>x.work),sumMembers=g=>g.reduce((a,x)=>a+x.members.length,0);
  const totals={recordedWorkKeys:works.length,declaredLogicalViews:works.reduce((s,w)=>s+w.logicalViews.length,0),independentMuseumObjectCount:null,recognizedAuthorityRoute:works.filter(w=>w.authorityRoute).length,unrecognizedAuthorityRoute:works.filter(w=>!w.authorityRoute).length,missingSourceAssetSHA:works.filter(w=>!w.sourceAssetSHA).length,strictSourceLocks:works.filter(w=>w.nativeSourceLocked).length,structuredRubbing:works.filter(w=>w.rubbing===true).length,editionOrImitationCues:works.filter(w=>w.reproductionCues.length>0).length,nativeLockedWithReproductionCues:works.filter(w=>w.nativeSourceLocked&&w.reproductionCues.some(x=>x!=='edition-declared')).length,authorityGroups:authorityGroups.length,authorityGroupMembers:sumMembers(authorityGroups),assetGroups:assetGroups.length,assetGroupMembers:sumMembers(assetGroups),containerGroups:containerGroups.length,albumGroups:albumGroups.length,explicitDistinctPaperPairs:geometry.declaredSeparatePaperPairs.length,similarTextPairs:similarText.length,declaredMetadataConflictWorks:works.filter(w=>w.conflicts.length).length};
  return {schema:'jizi-source-identity-review-v1',scope:'recorded work keys/logical-view declarations, not deduplicated museum objects; no source authenticity claim, no unification, no deletion, no image re-read',totals,groups:{authorityGroups,assetGroups,containerGroups,albumGroups},geometry,similarText,works};
}
module.exports={authorityRoute,recordChecks,prepareEntry,identityAudit,compareBoxes,viewEvidence};
