'use strict';
// A source-only planner. Receives disambiguated eligible slot pools from the
// existing composing engine. Never changes a glyph, a reading, a permission,
// an original corpus, a crop, or a raster/vector. No dependencies/network.
const A=require('node:assert/strict');
const H=/^[a-f0-9]{64}$/i;
const bit=i=>1n<<BigInt(i);
function num(x){let n=0;while(x){x&=x-1n;n++}return n}
function exactCover(masks,full,pinned=null,budget=50000){
 const sorted=[...masks].filter(([,x])=>x).sort(([a],[b])=>a.localeCompare(b,'en'));
 const masksBy=new Map(sorted),chosen=pinned&&masksBy.has(pinned)?[pinned]:[],start=chosen.length?(masksBy.get(pinned)||0n):0n;
 let covered=start;
 const greedy=chosen.slice();
 while(covered!==full){
   const s=sorted.filter(([k])=>!greedy.includes(k)).sort((a,b)=>num(b[1]&~covered)-num(a[1]&~covered)||a[0].localeCompare(b[0],'en'))[0];
   if(!s||!(s[1]&~covered))throw Error('impossible supplied coverage');greedy.push(s[0]);covered|=s[1];
 }
 let best=greedy,steps=0,cut=false;
 const visited=new Map();
 function dfs(c,pick){
   if(++steps>budget){cut=true;return}
   if(c===full){if(pick.length<best.length)best=pick.slice();return}
   if(pick.length>=best.length-1)return; // any remaining source would only tie or worsen
   const memo=visited.get(c);if(memo!==undefined&&memo<=pick.length)return;visited.set(c,pick.length);
   const left=full&~c,available=sorted.filter(([k,m])=>!pick.includes(k)&&(m&left)),max=Math.max(...available.map(([,m])=>num(m&left)),1);
   if(pick.length+Math.ceil(num(left)/max)>=best.length)return;
   let pivot=0n,options=null;
   for(let b=left;b;b&=b-1n){
     const q=b&-b,entries=available.filter(([,m])=>(m&q)!==0n);
     if(!options||entries.length<options.length){pivot=q;options=entries;if(options.length===1)break}
   }
   options.sort((a,b)=>num(b[1]&left)-num(a[1]&left)||a[0].localeCompare(b[0],'en'));
   for(const [k,m] of options){dfs(c|m,[...pick,k]);if(cut)return;}
 }
 if(full&&start!==full&&best.length>chosen.length+1)dfs(start,chosen);
 // On cutoff the greedy solution (or better feasible search result) remains.
 const max=Math.max(1,...sorted.map(([,m])=>num(m&~start)));
 const lower=chosen.length+Math.ceil(num(full&~start)/max);
 return {keys:best,upper:best.length,lower:cut?lower:best.length,optimal:!cut||lower===best.length,visits:steps,budgetCutoff:cut};
}
// Secondary optimization only over already validated, disambiguated original rows.
// Source count / coverage / pinned book precede this stage; no metadata or
// original-stroke inference is performed. A link means recorded positions in
// the same work/line with consecutive order, not necessarily pen connection.
const idCmp=(a,b)=>a.localeCompare(b,'en')|| (a<b?-1:a>b?1:0);
function usesBook(q,p){return !!(q&&p&&q.work===p.work)}
function adjacent(q,p){return usesBook(q,p)&&q.line===p.line&&q.order===p.order+1}
function measure(columns){let links=0,same=0,covered=0;const used=new Set();for(const col of columns){let prev=null;for(const q of col){if(q){covered++;used.add(q.work);if(adjacent(q,prev))links++;if(usesBook(q,prev))same++}prev=q}}return {covered,sourceCount:used.size,adjacentPairs:links,sameSourcePairs:same,sourceKeys:[...used].sort(idCmp)}}
function greedyRows(columns,pin){return columns.map(col=>{let prev=null;return col.map(raw=>{const pool=raw.slice(),score=q=>(q.work===pin?100:0)+(usesBook(q,prev)?10:0)+(adjacent(q,prev)?20:0);pool.sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id,'en'));const q=pool[0]||null;prev=q;return q})})}
const better=(a,b)=>!b||a.links>b.links||a.links===b.links&&(a.same>b.same||a.same===b.same&&a.rank<b.rank);
function allowedPool(raw,pin){const distinct=new Map();for(const q of raw)if(!distinct.has(q.id))distinct.set(q.id,q);let p=[...distinct.values()];if(pin&&p.some(q=>q.work===pin))p=p.filter(q=>q.work===pin);return p.sort((a,b)=>idCmp(a.id,b.id))}
function optimizeRun(run){let prev=[],steps=0;
 for(const pool of run){const cur=[];let global=null;const workBest=new Map(),idBest=new Map();for(const st of prev){if(better(st,global))global=st;if(better(st,workBest.get(st.q.work)))workBest.set(st.q.work,st);if(better(st,idBest.get(st.q.id)))idBest.set(st.q.id,st)}
  for(const q of pool){let best=null;if(!prev.length){best={q,links:0,same:0,rank:0,parent:null}}
   else for(const p of [global,workBest.get(q.work),q.order>1?idBest.get(q.work+'/'+q.line+'/'+(q.order-1)):null]){if(!p)continue;steps++;const x={q,links:p.links+Number(adjacent(q,p.q)),same:p.same+Number(usesBook(q,p.q)),rank:p.rank,parent:p};if(better(x,best))best=x}
   A.ok(best);cur.push(best)
  }
  // Rank complete path lexicographically by parent path then current ID;
  // rank is only a tie-break, and follows the existing deterministic ID style.
  cur.sort((a,b)=>(a.parent?.rank??0)-(b.parent?.rank??0)||idCmp(a.q.id,b.q.id));cur.forEach((x,i)=>x.rank=i);prev=cur
 }
 let end=null;for(const p of prev)if(better(p,end))end=p;const choices=[];for(let p=end;p;p=p.parent)choices.push(p.q);choices.reverse();A.equal(choices.length,run.length);return {choices,steps};
}
function selectRows(columns,pin=null){let steps=0;const rows=columns.map(col=>{const out=[];let run=[];function flush(){if(!run.length)return;const r=optimizeRun(run);out.push(...r.choices);steps+=r.steps;run=[]}for(const raw of col){const p=allowedPool(raw,pin);if(!p.length){flush();out.push(null)}else run.push(p)}flush();return out});return {rows,score:measure(rows),transitionEvaluations:steps};}
function chooseSecondary(columns,selected,allMasks,union,pin,optimal){
 const restricted=columns.map(col=>col.map(p=>p.filter(q=>selected.has(q.work))));const incumbent=greedyRows(restricted,pin),base=measure(incumbent),baseKeys=new Set(base.sourceKeys);
 // Preserve actual incumbent source count even if primary search was cut off.
 // Within one-source optimum, try every same-script full-cover source only;
 // don't enumerate exponential tied covers with >1 source.
 let candidates=[baseKeys];const pinRequired=pin&&allMasks.has(pin)&&allMasks.get(pin)!==0n;
 if(optimal&&base.sourceCount===1&&!pinRequired){candidates=[...allMasks].filter(([,mask])=>mask===union).map(([k])=>new Set([k]));A.ok(candidates.length);}
 let best=null,steps=0;for(const ks of candidates){const d=selectRows(columns.map(col=>col.map(p=>p.filter(q=>ks.has(q.work)))),pin);steps+=d.transitionEvaluations;A.equal(d.score.covered,base.covered);A.ok(d.score.sourceCount<=base.sourceCount);if(pinRequired)A.ok(d.score.sourceKeys.includes(pin));
   const cmp=best&&(d.score.sourceCount-best.score.sourceCount||best.score.adjacentPairs-d.score.adjacentPairs||best.score.sameSourcePairs-d.score.sameSourcePairs||idCmp(d.score.sourceKeys.join('|'),best.score.sourceKeys.join('|')));
   if(!best||cmp<0)best=d;
 }
 A.ok(best);A.ok(best.score.adjacentPairs>=base.adjacentPairs||best.score.sourceCount<base.sourceCount,'secondary choice regressed primary/tie semantics');
 return {...best,transitionEvaluations:steps,incumbent:base,sourceSetsCompared:candidates.length,secondaryOptimalScope:base.sourceCount===1&&optimal&&!pinRequired?'all full-cover one-work choices in chosen script':'fixed actual incumbent source set; alternate tied multiwork covers not searched'};
}
function plan(input,opt={}){
 const books=new Map(),ids=new Map();
 A.ok(Array.isArray(input.books)&&Array.isArray(input.columns),'expected books and resolved columns');
 A.ok(input.columns.length<=240&&input.columns.flat().length<=240,'max 240 slots; retain prior UI for larger requests');
 const positions=input.columns.flat(), budget=opt.budget??50000;
 A.ok(Number.isSafeInteger(budget)&&budget>=1&&budget<=1000000,'bounded search budget');
 for(const b of input.books){
   A.ok(b&&typeof b.key==='string'&&b.key&&!books.has(b.key)&&typeof b.artist==='string'&&typeof b.script==='string','invalid book');
   if(b.real!==true||b.nativeOriginal!==true||b.isolated===true)continue;
   A.ok(H.test(b.sourceSHA)&&H.test(b.lockSHA)&&H.test(b.fixtureSHA),'verified source receipt hashes needed');
   books.set(b.key,b);
 }
 for(const [i,t] of positions.entries()){
   A.ok(t&&typeof t.ch==='string'&&Array.isArray(t.pool),'resolved slot required');
   for(const q of t.pool){
     if(!books.has(q.work)||q.approved!==true||q.complete!==true||q.unresolved===true||q.restored===true||q.real!==true)continue;
     const b=books.get(q.work);
     A.ok(q.sourceSHA===b.sourceSHA&&q.lockSHA===b.lockSHA&&q.fixtureSHA===b.fixtureSHA&&H.test(q.alphaSHA)&&H.test(q.outlineSHA),'unbound evidence');
     A.ok(typeof q.id==='string'&&q.id===q.work+'/'+q.line+'/'+q.order&&typeof q.form==='string'&&Number.isSafeInteger(q.line)&&q.line>=0&&Number.isSafeInteger(q.order)&&q.order>=1&&Array.isArray(q.box)&&q.box.length===4&&q.box.every(x=>Number.isSafeInteger(x)&&x>=0)&&q.box[2]>0&&q.box[3]>0,'invalid source location');
     const identity=JSON.stringify([q.work,q.form,q.id,q.line,q.order,q.box,q.alphaSHA,q.outlineSHA,q.sourceSHA,q.lockSHA,q.fixtureSHA]);
     A.ok(!ids.has(q.id)||ids.get(q.id)===identity,'contradictory same ID');ids.set(q.id,identity);
   }
 }
 const eligible=b=>(!opt.script||b.script===opt.script)&&(!opt.artist||b.artist===opt.artist)&&(!opt.book||!opt.strict||b.key===opt.book);
 if(opt.book)A.ok(books.has(opt.book)&&eligible(books.get(opt.book)),'pinned work outside scope or no approved evidence');
 if(opt.strict)A.ok(opt.book,'strict requires pinned book');
 const scripts=[...new Set([...books.values()].filter(eligible).filter(b=>!opt.book||b.script===books.get(opt.book).script).map(b=>b.script))].sort();
 if(!scripts.length)scripts.push('');
 const groups=scripts.map(script=>{
   const valid=q=>books.has(q.work)&&eligible(books.get(q.work))&&books.get(q.work).script===script&&q.approved===true&&q.complete===true&&q.unresolved!==true&&q.restored!==true&&q.real===true&&ids.has(q.id);
   const masks=new Map();let union=0n;const pools=positions.map((t,i)=>t.pool.filter(valid).filter(q=>{masks.set(q.work,(masks.get(q.work)||0n)|bit(i));union|=bit(i);return true}));
   // Pin means use the requested work if it has any actual matching slot.
   const sol=exactCover(masks,union,opt.book,budget);
   return {script,union,pools,masks,sol,hits:num(union)};
 }).sort((a,b)=>b.hits-a.hits||a.sol.upper-b.sol.upper||a.script.localeCompare(b.script,'zh-Hans'));
 const g=groups[0],selected=new Set(g.sol.keys);
 let off=0;const columns=input.columns.map(col=>col.map(()=>g.pools[off++]));
 const secondary=chooseSecondary(columns,selected,g.masks,g.union,opt.book,g.sol.optimal),used=new Set(secondary.score.sourceKeys),slots=[];let index=0;
 for(const [column,col]of input.columns.entries())for(const [row,t]of col.entries()){const q=secondary.rows[column][row];slots.push({index:index++,column,row,ch:t.ch,status:q?'native-original':'missing',source:q?{...q}:null})}
 const certificate=g.sol.optimal&&groups.filter(a=>a.hits===g.hits).every(a=>a.sol.lower>=used.size);
 return {schema:'jizi-original-source-plan-v1',scope:{script:g.script,artist:opt.artist||null,book:opt.book||null,strict:!!opt.strict},coverage:{filled:g.hits,total:positions.length,missing:positions.length-g.hits},sourceCount:used.size,sources:[...used].sort().map(k=>{const b=books.get(k);return {key:b.key,name:b.name,artist:b.artist,script:b.script,sourceSHA:b.sourceSHA,lockSHA:b.lockSHA,fixtureSHA:b.fixtureSHA,sourceURL:b.sourceURL}}),minimumProved:certificate,selectionProof:{metric:'same original work/line and successive recorded order; column breaks and missing slots are boundaries',adjacentPairs:secondary.score.adjacentPairs,sameSourcePairs:secondary.score.sameSourcePairs,incumbent:secondary.incumbent,scope:secondary.secondaryOptimalScope,sourceSetsCompared:secondary.sourceSetsCompared,transitionEvaluations:secondary.transitionEvaluations},search:groups.map(a=>({script:a.script,coverage:a.hits,lower:a.sol.lower,upper:a.sol.upper,optimal:a.sol.optimal,states:a.sol.visits,budgetCutoff:a.sol.budgetCutoff})),slots};
}
module.exports={exactCover,plan,selectRows,measure,greedyRows};
